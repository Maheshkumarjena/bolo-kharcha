'use client';

import React, { useMemo, useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatINR } from '@/lib/money';
import { getTodayIST } from '@/lib/dates';
import { Wallet, AlertTriangle, CheckCircle2, Edit2, Loader2, Save } from 'lucide-react';

export default function BudgetsPage() {
  const today = getTodayIST();
  const currentMonthStr = today.substring(0, 7);

  const [month, setMonth] = useState<string>(currentMonthStr);
  const [categories, setCategories] = useState<any[]>([]);
  const [budgets, setBudgets] = useState<any[]>([]);
  const [overallSpending, setOverallSpending] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  // Edit budget modal state
  const [editingCategory, setEditingCategory] = useState<any | null>(null);
  const [editAmount, setEditAmount] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);

  useEffect(() => {
    fetchData();
  }, [month]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [catRes, bRes] = await Promise.all([
        fetch('/api/categories'),
        fetch(`/api/budgets?month=${month}`),
      ]);

      const [catJson, bJson] = await Promise.all([
        catRes.json(),
        bRes.json(),
      ]);

      if (catJson.data) {
        setCategories(catJson.data);
      }

      if (bJson.data) {
        setBudgets(bJson.data.budgets || []);
        setOverallSpending(bJson.data.overallSpending || 0);
      }
    } catch (err) {
      console.error('Failed to load budgets', err);
    } finally {
      setLoading(false);
    }
  };

  const budgetsByCategory = useMemo(() => {
    return new Map(budgets.map((budget) => [budget.category_id, budget]));
  }, [budgets]);

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editAmount || Number(editAmount) <= 0) return;

    setSaving(true);
    try {
      const res = await fetch('/api/budgets', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          month,
          category_id: editingCategory?.id || null,
          amount: Number(editAmount),
        }),
      });

      if (res.ok) {
        setEditingCategory(null);
        setEditAmount('');
        fetchData();
      }
    } catch (err) {
      console.error('Failed to save budget', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header & Month Picker */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Wallet className="h-6 w-6 text-brand-400" /> Monthly Budgets
          </h1>
          <p className="text-sm text-slate-400">
            Set spending limits per category & monitor over-budget warnings
          </p>
        </div>

        <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 p-1.5 rounded-xl">
          <label className="text-xs font-medium text-slate-400 pl-2">Month:</label>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white"
          />
        </div>
      </div>

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3 text-slate-500">
          <Loader2 className="h-8 w-8 animate-spin text-brand-500" />
          <span className="text-sm font-medium">Loading monthly budgets...</span>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Category Budget Progress Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {categories.map((cat) => {
              const bObj = budgetsByCategory.get(cat.id);
              const budgetAmount = bObj ? Number(bObj.amount) : 0;
              const spent = bObj ? bObj.spent : 0;
              const progress = bObj ? bObj.progress : 0;
              const isOver = bObj ? bObj.isOverBudget : false;

              return (
                <div
                  key={cat.id}
                  className={`p-5 rounded-2xl border transition-all space-y-3 ${
                    isOver
                      ? 'border-red-500/40 bg-red-500/5'
                      : 'border-slate-800 bg-slate-900/60 backdrop-blur-md'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-base text-white">{cat.name}</span>
                    <button
                      onClick={() => {
                        setEditingCategory(cat);
                        setEditAmount(budgetAmount > 0 ? String(budgetAmount) : '');
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-brand-400 hover:bg-slate-800 transition-colors"
                      title="Set budget"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex items-baseline justify-between text-xs font-semibold">
                    <span className="text-slate-400">
                      Spent: <strong className="text-white">{formatINR(spent)}</strong>
                    </span>
                    <span className="text-slate-400">
                      Budget:{' '}
                      <strong className="text-brand-400">
                        {budgetAmount > 0 ? formatINR(budgetAmount) : 'Not Set'}
                      </strong>
                    </span>
                  </div>

                  {/* Progress Bar */}
                  {budgetAmount > 0 ? (
                    <div className="space-y-1">
                      <div className="w-full h-2.5 rounded-full bg-slate-950 overflow-hidden border border-slate-800">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isOver ? 'bg-red-500' : progress > 80 ? 'bg-amber-500' : 'bg-brand-500'
                          }`}
                          style={{ width: `${Math.min(100, progress)}%` }}
                        />
                      </div>

                      <div className="flex justify-between items-center text-[11px]">
                        <span className={`font-bold ${isOver ? 'text-red-400' : 'text-slate-400'}`}>
                          {progress}% Used
                        </span>
                        {isOver ? (
                          <span className="text-red-400 font-bold flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3" /> Over budget by {formatINR(spent - budgetAmount)}
                          </span>
                        ) : (
                          <span className="text-emerald-400 font-medium">
                            {formatINR(budgetAmount - spent)} remaining
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 italic">No budget set for this category.</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Edit Budget Modal */}
      {editingCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-2xl">
            <h3 className="text-lg font-bold text-white">
              Set Budget for {editingCategory.name}
            </h3>

            <form onSubmit={handleSaveBudget} className="space-y-4">
              <div>
                <label className="text-xs font-medium text-slate-400 block mb-1">
                  Monthly Limit (₹) for {month}
                </label>
                <Input
                  type="number"
                  placeholder="e.g. 5000"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  required
                  className="text-lg font-bold text-brand-400"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setEditingCategory(null)}
                  disabled={saving}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Budget'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
