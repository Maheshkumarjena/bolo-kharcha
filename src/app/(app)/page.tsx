'use client';

import React, { useState, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { MicRecorder } from '@/components/voice/MicRecorder';
import { TransactionItem } from '@/components/transactions/TransactionItem';
import { Toast } from '@/components/ui/toast';
import { formatINR } from '@/lib/money';
import { getTodayIST } from '@/lib/dates';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import { History } from 'lucide-react';

const ConfirmCards = dynamic(
  () => import('@/components/voice/ConfirmCards').then((mod) => mod.ConfirmCards),
  {
    ssr: false,
    loading: () => (
      <div className="p-6 rounded-2xl border border-slate-800 bg-slate-900/60 text-sm text-slate-400">
        Preparing confirmation cards...
      </div>
    ),
  },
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

export default function HomePage() {
  const [categories, setCategories] = useState<any[]>([]);
  const [recentTransactions, setRecentTransactions] = useState<any[]>([]);
  const [todayTotal, setTodayTotal] = useState<number>(0);
  const [monthTotal, setMonthTotal] = useState<number>(0);

  // Parsing & Confirm workflow state
  const [transcript, setTranscript] = useState<string | null>(null);
  const [parsedItems, setParsedItems] = useState<any[] | null>(null);
  const [needsClarification, setNeedsClarification] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    fetchInitialData();
  }, []);

  const loadCategories = useCallback(async () => {
    if (categories.length > 0) return categories;

    const catRes = await fetch('/api/categories');
    const catJson = await catRes.json();
    const nextCategories = catJson.raw || [];
    setCategories(nextCategories);
    return nextCategories;
  }, [categories]);

  const fetchInitialData = async () => {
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
      console.error('Failed to load home data', err);
    }
  };

  const handleTranscript = async (spokenText: string) => {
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

    setToast(`Saved ${itemsToSave.length} ${itemsToSave.length === 1 ? 'expense' : 'expenses'} successfully!`);
    setTranscript(null);
    setParsedItems(null);
    setNeedsClarification(null);
    fetchInitialData();
  };

  const handleReplyClarification = async (replyText: string) => {
    const newTranscript = `${transcript} ${replyText}`;
    await handleTranscript(newTranscript);
  };

  return (
    <div className="space-y-8 max-w-xl mx-auto pt-2">
      {/* Dynamic Voice Recording vs Confirmation Mode */}
      {parsedItems !== null ? (
        <ConfirmCards
          key={transcript || 'confirm'}
          transcript={transcript || ''}
          initialItems={parsedItems}
          categories={categories}
          needsClarification={needsClarification}
          onSaveAll={handleSaveAll}
          onCancel={() => {
            setTranscript(null);
            setParsedItems(null);
            setNeedsClarification(null);
          }}
          onReplyClarification={handleReplyClarification}
        />
      ) : (
        <div className="space-y-6 text-center">
          {/* Greeting Header */}
          <div className="space-y-1">
            <h2 className="text-2xl font-bold tracking-tight text-white">
              Voice Expense Logger 🎙️
            </h2>
            <p className="text-sm text-slate-400">
              Speak naturally in Hinglish, English, or Hindi
            </p>
          </div>

          {/* Mic Recorder Component */}
          <MicRecorder onTranscript={handleTranscript} />

          {/* Summary Cards */}
          <div className="grid grid-cols-2 gap-4 text-left pt-2">
            <div className="p-4 rounded-2xl border border-slate-800 bg-slate-900/60 backdrop-blur-md space-y-1">
              <span className="text-xs text-slate-400 font-medium">Spent Today</span>
              <div className="text-2xl font-extrabold text-white">
                {formatINR(todayTotal)}
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-slate-800 bg-slate-900/60 backdrop-blur-md space-y-1">
              <span className="text-xs text-slate-400 font-medium">This Month</span>
              <div className="text-2xl font-extrabold text-brand-400">
                {formatINR(monthTotal)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Recent Activity Section */}
      <div className="space-y-3 pt-4 border-t border-slate-800">
        <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
          <span className="flex items-center gap-1.5">
            <History className="h-3.5 w-3.5" /> Recent Entries
          </span>
          <a href="/transactions" className="text-brand-400 hover:underline">
            View All →
          </a>
        </div>

        {recentTransactions.length === 0 ? (
          <div className="p-6 text-center border border-dashed border-slate-800 rounded-2xl text-slate-500 text-xs">
            No recent expenses logged yet. Hold the mic button above to speak your first expense!
          </div>
        ) : (
          <div className="space-y-2">
            {recentTransactions.map((tx) => (
              <TransactionItem
                key={tx.id}
                transaction={tx}
                onEdit={() => {}}
                onDelete={async (id) => {
                  await fetch(`/api/transactions/${id}`, { method: 'DELETE' });
                  fetchInitialData();
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Toast Notification */}
      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </div>
  );
}
