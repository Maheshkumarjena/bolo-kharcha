'use client';

import React, { useMemo, useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatINR } from '@/lib/money';
import { getTodayIST } from '@/lib/dates';
import { Wallet, AlertTriangle, CheckCircle2, Edit2, Loader2, Save, X, Sparkles, PieChart } from 'lucide-react';

const BUDGET_PRESETS = [2000, 5000, 10000, 20000, 50000];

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

  // Overall totals across all budgeted categories
  const { totalBudgeted, totalSpentInBudgeted, overBudgetCount } = useMemo(() => {
    let bTotal = 0;
    let sTotal = 0;
    let over = 0;
    budgets.forEach((b) => {
      const bAmt = Number(b.amount || 0);
      const sAmt = Number(b.spent || 0);
      bTotal += bAmt;
      sTotal += sAmt;
      if (sAmt > bAmt && bAmt > 0) over += 1;
    });
    return { totalBudgeted: bTotal, totalSpentInBudgeted: sTotal, overBudgetCount: over };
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
      {/* Header & Month Selector */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white flex items-center gap-2">
            <Wallet className="h-6 w-6 text-brand-400" /> Category Budgets
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Set spending limits per category & receive over-budget alerts
          </p>
        </div>

        <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 p-1.5 rounded-2xl">
          <label className="text-xs font-bold text-slate-400 pl-2">Month:</label>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs font-bold text-white focus:outline-none focus:border-brand-500"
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
          {/* Summary Banner Card */}
          <div className="p-4 sm:p-5 rounded-2xl border border-brand-500/20 bg-slate-950/70 backdrop-blur-md grid grid-cols-1 sm:grid-cols-3 gap-4 shadow-xl">
            <div className="space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Budget Set</span>
              <div className="text-2xl font-black text-brand-300">
                {totalBudgeted > 0 ? formatINR(totalBudgeted) : '₹0'}
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Overall Month Spent</span>
              <div className="text-2xl font-black text-white">
                {formatINR(overallSpending)}
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Budget Health</span>
              <div className="flex items-center gap-2">
                {overBudgetCount > 0 ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-500/15 border border-red-500/30 text-red-400 text-xs font-black">
                    <AlertTriangle className="h-3.5 w-3.5" /> {overBudgetCount} Over Limit
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-black">
                    <CheckCircle2 className="h-3.5 w-3.5" /> All Within Limit
                  </span>
                )}
              </div>
            </div>
          </div>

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
                  className={`p-4 sm:p-5 rounded-2xl border transition-all space-y-3 shadow-md ${
                    isOver
                      ? 'border-red-500/40 bg-red-950/20'
                      : budgetAmount > 0 && progress > 80
                      ? 'border-amber-500/40 bg-slate-950/70'
                      : 'border-slate-800/90 bg-slate-950/70'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-base text-white flex items-center gap-2">
                      <div className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: cat.color || '#22c55e' }} />
                      {cat.name}
                    </span>
                    <button
                      onClick={() => {
                        setEditingCategory(cat);
                        setEditAmount(budgetAmount > 0 ? String(budgetAmount) : '');
                      }}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-slate-300 hover:text-brand-300 hover:border-slate-700 active:scale-95 transition-all"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                      <span>{budgetAmount > 0 ? 'Edit' : 'Set'}</span>
                    </button>
                  </div>

                  <div className="flex items-baseline justify-between text-xs font-semibold">
                    <span className="text-slate-400">
                      Spent: <strong className="text-white font-black">{formatINR(spent)}</strong>
                    </span>
                    <span className="text-slate-400">
                      Limit:{' '}
                      <strong className="text-brand-300 font-black">
                        {budgetAmount > 0 ? formatINR(budgetAmount) : 'Not Set'}
                      </strong>
                    </span>
                  </div>

                  {/* Progress Bar */}
                  {budgetAmount > 0 ? (
                    <div className="space-y-1.5">
                      <div className="w-full h-2.5 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isOver ? 'bg-red-500' : progress > 80 ? 'bg-amber-500' : 'bg-gradient-to-r from-brand-500 to-emerald-400'
                          }`}
                          style={{ width: `${Math.min(100, progress)}%` }}
                        />
                      </div>

                      <div className="flex justify-between items-center text-[11px]">
                        <span className={`font-bold ${isOver ? 'text-red-400' : 'text-slate-400'}`}>
                          {progress}% Used
                        </span>
                        {isOver ? (
                          <span className="text-red-400 font-extrabold flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3" /> Over by {formatINR(spent - budgetAmount)}
                          </span>
                        ) : (
                          <span className="text-emerald-400 font-bold">
                            {formatINR(budgetAmount - spent)} left
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 italic">No spending budget set for this category.</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Edit Budget Modal */}
      {editingCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl relative">
            <button
              onClick={() => setEditingCategory(null)}
              className="absolute top-4 right-4 p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="space-y-1">
              <h3 className="text-lg font-bold text-white">
                Budget for {editingCategory.name}
              </h3>
              <p className="text-xs text-slate-400">Set maximum target limit for month ({month})</p>
            </div>

            <form onSubmit={handleSaveBudget} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">
                  Monthly Limit (₹)
                </label>
                <Input
                  type="number"
                  placeholder="e.g. 5000"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  required
                  className="text-xl font-black text-brand-400 bg-slate-950 border-slate-800 rounded-xl"
                />
              </div>

              {/* Preset quick buttons */}
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Quick presets</span>
                <div className="flex flex-wrap gap-1.5">
                  {BUDGET_PRESETS.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setEditAmount(String(amt))}
                      className="px-2.5 py-1 text-xs font-bold rounded-lg bg-slate-950 border border-slate-800 text-slate-300 hover:text-brand-300 hover:border-brand-500/40 active:scale-95 transition-all"
                    >
                      {formatINR(amt)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setEditingCategory(null)}
                  disabled={saving}
                  className="text-slate-400 rounded-xl"
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={saving} className="bg-brand-500 text-slate-950 font-black rounded-xl px-5">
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

