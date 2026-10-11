'use client';

import React, { useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import { ArrowRight, History, Camera } from 'lucide-react';
import { MicRecorder } from '@/components/voice/MicRecorder';
import { TransactionItem } from '@/components/transactions/TransactionItem';
import { Toast } from '@/components/ui/toast';
import { formatINR } from '@/lib/money';
import { getTodayIST } from '@/lib/dates';

const ConfirmCards = dynamic(
  () => import('@/components/voice/ConfirmCards').then((mod) => mod.ConfirmCards),
  {
    ssr: false,
    loading: () => (
      <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-5 text-sm text-slate-400">
        Preparing confirmation cards...
      </div>
    ),
  },
);

const ReceiptScannerModal = dynamic(
  () => import('@/components/receipt/ReceiptScannerModal').then((mod) => mod.ReceiptScannerModal),
  { ssr: false },
);

const TransactionDialog = dynamic(
  () => import('@/components/transactions/TransactionDialog').then((mod) => mod.TransactionDialog),
  { ssr: false },
);

const ConfirmDeleteModal = dynamic(
  () => import('@/components/transactions/ConfirmDeleteModal').then((mod) => mod.ConfirmDeleteModal),
  { ssr: false },
);

function resolveCategoryId(
  id: string | null | undefined,
  slug: string | null | undefined,
  categoriesById: Map<string, any>,
  categoriesBySlug: Map<string, any>,
) {
  if (id && categoriesById.has(id)) return id;
  if (slug) return categoriesBySlug.get(slug)?.id || undefined;
  return undefined;
}

interface HomeClientProps {
  initialRecentTransactions: any[];
  initialTodayTotal: number;
  initialMonthTotal: number;
}

export function HomeClient({
  initialRecentTransactions,
  initialTodayTotal,
  initialMonthTotal,
}: HomeClientProps) {
  const [categories, setCategories] = useState<any[]>([]);
  const [dialogCategories, setDialogCategories] = useState<any[]>([]);
  const [recentTransactions, setRecentTransactions] = useState<any[]>(initialRecentTransactions);
  const [todayTotal, setTodayTotal] = useState<number>(initialTodayTotal);
  const [monthTotal, setMonthTotal] = useState<number>(initialMonthTotal);
  const [transcript, setTranscript] = useState<string | null>(null);
  const [parsedItems, setParsedItems] = useState<any[] | null>(null);
  const [needsClarification, setNeedsClarification] = useState<string | null>(null);
  const [sourceType, setSourceType] = useState<'voice' | 'receipt'>('voice');
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);

  const handleReceiptScanned = (result: { receipt: any; items: any[]; summary: string }) => {
    setTranscript(result.summary || `${result.receipt?.merchant} Receipt`);
    setParsedItems(result.items);
    setNeedsClarification(null);
    setSourceType('receipt');
  };

  // Edit & Delete state
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<any | null>(null);
  const [deletingTransaction, setDeletingTransaction] = useState<any | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [toast, setToast] = useState<{ message: string; lastDeletedId?: string } | null>(null);

  const showToast = (toastInput: string | { message: string; lastDeletedId?: string }) => {
    if (typeof toastInput === 'string') {
      setToast({ message: toastInput });
    } else {
      setToast(toastInput);
    }
  };

  const loadCategories = useCallback(async () => {
    if (categories.length > 0 && dialogCategories.length > 0) return categories;

    try {
      const catRes = await fetch('/api/categories');
      const catJson = await catRes.json();
      const nextRaw = catJson.raw || [];
      const nextData = catJson.data || [];
      setCategories(nextRaw);
      setDialogCategories(nextData);
      return nextRaw;
    } catch (err) {
      console.error('Failed to load categories', err);
      return [];
    }
  }, [categories, dialogCategories]);

  const refreshHomeData = async () => {
    try {
      const today = getTodayIST();
      const monthStart = format(startOfMonth(new Date(today + 'T00:00:00')), 'yyyy-MM-dd');
      const monthEnd = format(endOfMonth(new Date(today + 'T00:00:00')), 'yyyy-MM-dd');

      const [txRes, summaryRes] = await Promise.all([
        fetch('/api/transactions?limit=5'),
        fetch(`/api/summary?from=${monthStart}&to=${monthEnd}`),
      ]);

      const [txJson, summaryJson] = await Promise.all([
        txRes.json(),
        summaryRes.json(),
      ]);

      if (txJson.data) setRecentTransactions(txJson.data);

      if (summaryJson.data) {
        const todayRow = summaryJson.data.byDay?.find((day: any) => day.date === today);
        setTodayTotal(Number(todayRow?.expense || 0));
        setMonthTotal(Number(summaryJson.data.totalExpense || 0));
      }
    } catch (err) {
      console.error('Failed to refresh home data', err);
    }
  };

  const handleTranscript = async (spokenText: string) => {
    setSourceType('voice');
    const categoriesPromise = loadCategories();
    const parsePromise = fetch('/api/voice/parse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transcript: spokenText }),
    });

    const [res] = await Promise.all([parsePromise, categoriesPromise]);
    const json = await res.json();
    if (!res.ok || json.error) {
      throw new Error(json.error?.message || 'Failed to parse voice transcript');
    }

    if (json.data?.discarded || ((json.data?.items || []).length === 0 && !json.data?.needs_clarification)) {
      showToast('No expense detected. Try saying an amount and item, like "40 ka chai".');
      setTranscript(null);
      setParsedItems(null);
      setNeedsClarification(null);
      return;
    }

    setTranscript(spokenText);
    setParsedItems(json.data.items || []);
    setNeedsClarification(json.data.needs_clarification || null);
  };

  const handleSaveAll = async (itemsToSave: any[]) => {
    const categoryList = await loadCategories();
    const categoriesBySlug = new Map<string, any>(categoryList.map((category: any) => [category.slug, category]));
    const categoriesById = new Map<string, any>(categoryList.map((category: any) => [category.id, category]));

    const payload = itemsToSave.map((item) => ({
      type: item.type,
      amount: item.amount,
      category_id: resolveCategoryId(item.category_id, item.category_slug, categoriesById, categoriesBySlug),
      subcategory_id: resolveCategoryId(item.subcategory_id, item.subcategory_slug, categoriesById, categoriesBySlug),
      description: item.description || undefined,
      payment_method: item.payment_method || undefined,
      occurred_on: item.date,
      source: 'voice',
      raw_transcript: transcript,
    }));

    const res = await fetch('/api/transactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      throw new Error('Failed to save parsed expenses');
    }

    showToast(`Saved ${itemsToSave.length} ${itemsToSave.length === 1 ? 'expense' : 'expenses'} successfully!`);
    setTranscript(null);
    setParsedItems(null);
    setNeedsClarification(null);
    refreshHomeData();
  };

  const handleReplyClarification = async (replyText: string) => {
    const newTranscript = `${transcript} ${replyText}`;
    await handleTranscript(newTranscript);
  };

  // Edit Expense Handler
  const handleOpenEdit = async (tx: any) => {
    await loadCategories();
    setEditingTransaction(tx);
    setIsDialogOpen(true);
  };

  const handleSaveTransaction = async (data: any) => {
    if (editingTransaction) {
      const res = await fetch(`/api/transactions/${editingTransaction.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('Failed to update transaction');
      showToast('Expense updated successfully');
    } else {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('Failed to create transaction');
      showToast('Expense created successfully');
    }
    setIsDialogOpen(false);
    setEditingTransaction(null);
    refreshHomeData();
  };

  // Delete & Restore Handlers
  const handleConfirmDelete = async () => {
    if (!deletingTransaction) return;
    setDeleteLoading(true);
    try {
      const id = deletingTransaction.id;
      const res = await fetch(`/api/transactions/${id}`, { method: 'DELETE' });
      if (res.ok) {
        showToast({
          message: 'Expense deleted',
          lastDeletedId: id,
        });
        setDeletingTransaction(null);
        refreshHomeData();
      } else {
        showToast('Failed to delete expense');
      }
    } catch (err) {
      console.error('Failed to delete transaction', err);
      showToast('Failed to delete expense');
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleRestoreTransaction = async (id: string) => {
    try {
      const res = await fetch(`/api/transactions/${id}/restore`, { method: 'POST' });
      if (res.ok) {
        showToast('Expense restored successfully');
        refreshHomeData();
      }
    } catch (err) {
      console.error('Failed to restore transaction', err);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-7">
      {parsedItems !== null ? (
        <ConfirmCards
          key={transcript || 'confirm'}
          transcript={transcript || ''}
          initialItems={parsedItems}
          categories={categories}
          needsClarification={needsClarification}
          sourceType={sourceType}
          onSaveAll={handleSaveAll}
          onCancel={() => {
            setTranscript(null);
            setParsedItems(null);
            setNeedsClarification(null);
            setSourceType('voice');
          }}
          onReplyClarification={handleReplyClarification}
        />
      ) : (
        <div className="space-y-6">
          <div className="space-y-1.5 text-center">
            <span className="inline-block px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-brand-500/10 text-brand-300 border border-brand-500/20">
              Voice & Vision AI Quick Capture
            </span>
            <h2 className="text-xl sm:text-2xl md:text-3xl font-black tracking-tight text-white">
              Say it or Snap it. Done.
            </h2>
            <p className="mx-auto max-w-md text-xs sm:text-sm text-slate-400">
              Log daily expenses with voice in Hinglish/Hindi or snap a receipt photo.
            </p>
          </div>

          <div className="space-y-3.5">
            <MicRecorder onTranscript={handleTranscript} />

            {/* Scan Receipt Action Button */}
            <div className="flex items-center justify-center">
              <button
                type="button"
                onClick={() => setIsReceiptModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-800/90 bg-slate-900/80 hover:bg-slate-800/90 hover:border-emerald-500/50 px-4 py-2 text-xs sm:text-sm font-bold text-slate-200 shadow-md backdrop-blur-md transition-all active:scale-95 group"
              >
                <div className="h-6 w-6 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Camera className="h-3.5 w-3.5 stroke-[2.5]" />
                </div>
                <span>Scan Receipt / Bill</span>
                <span className="text-[10px] uppercase font-extrabold px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                  AI OCR
                </span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-left">
            <div className="rounded-2xl border border-slate-800/80 bg-slate-950/60 p-3 sm:p-4 shadow-sm backdrop-blur-md">
              <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Today's Spent
              </span>
              <div className="mt-0.5 text-lg sm:text-xl md:text-2xl font-black text-white">{formatINR(todayTotal)}</div>
            </div>

            <div className="rounded-2xl border border-emerald-500/20 bg-emerald-950/20 p-3 sm:p-4 shadow-sm backdrop-blur-md">
              <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                This Month
              </span>
              <div className="mt-0.5 text-lg sm:text-xl md:text-2xl font-black text-emerald-300">{formatINR(monthTotal)}</div>
            </div>
          </div>

        </div>

      )}

      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-400">
          <span className="flex items-center gap-1.5">
            <History className="h-3.5 w-3.5" /> Recent entries
          </span>
          <Link href="/transactions" className="inline-flex items-center gap-1 text-brand-300 hover:text-brand-200">
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {recentTransactions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/30 p-6 text-center text-xs text-slate-500">
            No recent entries yet. Speak or type one expense to start.
          </div>
        ) : (
          <div className="space-y-2">
            {recentTransactions.map((tx) => (
              <TransactionItem
                key={tx.id}
                transaction={tx}
                onEdit={handleOpenEdit}
                onDelete={(_, fullTx) => setDeletingTransaction(fullTx || tx)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Edit Transaction Dialog */}
      <TransactionDialog
        isOpen={isDialogOpen}
        onClose={() => {
          setIsDialogOpen(false);
          setEditingTransaction(null);
        }}
        onSave={handleSaveTransaction}
        categories={dialogCategories.length > 0 ? dialogCategories : categories}
        initialData={editingTransaction}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={!!deletingTransaction}
        onClose={() => setDeletingTransaction(null)}
        onConfirm={handleConfirmDelete}
        transaction={deletingTransaction}
        loading={deleteLoading}
      />

      {/* Toast Notification */}
      {toast && (
        <Toast
          message={toast.message}
          onUndo={
            toast.lastDeletedId
              ? () => {
                  handleRestoreTransaction(toast.lastDeletedId!);
                  setToast(null);
                }
              : undefined
          }
          onClose={() => setToast(null)}
        />
      )}

      {/* Receipt Scanner Modal */}
      <ReceiptScannerModal
        isOpen={isReceiptModalOpen}
        onClose={() => setIsReceiptModalOpen(false)}
        onReceiptScanned={handleReceiptScanned}
      />
    </div>
  );
}
