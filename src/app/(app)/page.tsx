'use client';

import React, { useState, useEffect } from 'react';
import { MicRecorder } from '@/components/voice/MicRecorder';
import { ConfirmCards } from '@/components/voice/ConfirmCards';
import { TransactionItem } from '@/components/transactions/TransactionItem';
import { Toast } from '@/components/ui/toast';
import { formatINR } from '@/lib/money';
import { Sparkles, ReceiptText, CheckCircle2, History } from 'lucide-react';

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

  const fetchInitialData = async () => {
    try {
      // 1. Categories
      const catRes = await fetch('/api/categories');
      const catJson = await catRes.json();
      if (catJson.raw) setCategories(catJson.raw);

      // 2. Recent Transactions
      const txRes = await fetch('/api/transactions?limit=5');
      const txJson = await txRes.json();
      if (txJson.data) {
        setRecentTransactions(txJson.data);
      }

      // 3. Totals
      const allTxRes = await fetch('/api/transactions?limit=100');
      const allTxJson = await allTxRes.json();
      if (allTxJson.data) {
        const todayStr = new Date().toISOString().split('T')[0];
        const currentMonthStr = todayStr.substring(0, 7);

        let todaySum = 0;
        let monthSum = 0;

        allTxJson.data.forEach((t: any) => {
          if (t.type === 'expense') {
            if (t.occurred_on === todayStr) todaySum += Number(t.amount);
            if (t.occurred_on.startsWith(currentMonthStr)) monthSum += Number(t.amount);
          }
        });

        setTodayTotal(todaySum);
        setMonthTotal(monthSum);
      }
    } catch (err) {
      console.error('Failed to load home data', err);
    }
  };

  const handleTranscript = async (spokenText: string) => {
    const res = await fetch('/api/voice/parse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transcript: spokenText }),
    });

    const json = await res.json();
    if (!res.ok || json.error) {
      throw new Error(json.error?.message || 'Failed to parse voice transcript');
    }

    setTranscript(spokenText);
    setParsedItems(json.data.items || []);
    setNeedsClarification(json.data.needs_clarification || null);
  };

  const handleSaveAll = async (itemsToSave: any[]) => {
    const payload = itemsToSave.map((item) => ({
      type: item.type,
      amount: item.amount,
      category_id: item.category_id || undefined,
      subcategory_id: item.subcategory_id || undefined,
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
