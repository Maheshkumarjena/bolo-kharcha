'use client';

import React, { useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import { ArrowRight, History } from 'lucide-react';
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
  const [recentTransactions, setRecentTransactions] = useState<any[]>(initialRecentTransactions);
  const [todayTotal, setTodayTotal] = useState<number>(initialTodayTotal);
  const [monthTotal, setMonthTotal] = useState<number>(initialMonthTotal);
  const [transcript, setTranscript] = useState<string | null>(null);
  const [parsedItems, setParsedItems] = useState<any[] | null>(null);
  const [needsClarification, setNeedsClarification] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadCategories = useCallback(async () => {
    if (categories.length > 0) return categories;

    const catRes = await fetch('/api/categories');
    const catJson = await catRes.json();
    const nextCategories = catJson.raw || [];
    setCategories(nextCategories);
    return nextCategories;
  }, [categories]);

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
      setToast('No expense detected. Try saying an amount and item, like "40 ka chai".');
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

    setToast(`Saved ${itemsToSave.length} ${itemsToSave.length === 1 ? 'expense' : 'expenses'} successfully!`);
    setTranscript(null);
    setParsedItems(null);
    setNeedsClarification(null);
    refreshHomeData();
  };

  const handleReplyClarification = async (replyText: string) => {
    const newTranscript = `${transcript} ${replyText}`;
    await handleTranscript(newTranscript);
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
          onSaveAll={handleSaveAll}
          onCancel={() => {
            setTranscript(null);
            setParsedItems(null);
            setNeedsClarification(null);
          }}
          onReplyClarification={handleReplyClarification}
        />
      ) : (
        <div className="space-y-6">
          <div className="space-y-2 text-center">
            <p className="text-xs font-semibold uppercase text-brand-300">Quick capture</p>
            <h2 className="text-3xl font-black tracking-tight text-white">Say it. Review it. Done.</h2>
            <p className="mx-auto max-w-md text-sm text-slate-400">
              Log daily expenses naturally in Hinglish, Hindi, or English.
            </p>
          </div>

          <MicRecorder onTranscript={handleTranscript} />

          <div className="grid grid-cols-2 gap-3 text-left">
            <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4">
              <span className="text-xs font-medium text-slate-500">Today</span>
              <div className="mt-1 text-2xl font-black text-white">{formatINR(todayTotal)}</div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4">
              <span className="text-xs font-medium text-slate-500">This month</span>
              <div className="mt-1 text-2xl font-black text-brand-300">{formatINR(monthTotal)}</div>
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
                onEdit={() => {}}
                onDelete={async (id) => {
                  await fetch(`/api/transactions/${id}`, { method: 'DELETE' });
                  refreshHomeData();
                }}
              />
            ))}
          </div>
        )}
      </div>

      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </div>
  );
}
