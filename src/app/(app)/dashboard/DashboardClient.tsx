'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import dynamic from 'next/dynamic';
import { Button } from '@/components/ui/button';
import { formatINR } from '@/lib/money';
import { getTodayIST } from '@/lib/dates';
import { format, startOfMonth, endOfMonth, subMonths, startOfYear } from 'date-fns';
import {
  PieChart as PieIcon,
  BarChart3,
  Download,
  Calendar,
  TrendingDown,
  TrendingUp,
  Wallet,
  Loader2,
  Sparkles,
} from 'lucide-react';

const ChartSkeleton = () => (
  <div className="h-[280px] w-full rounded-2xl border border-slate-800/80 bg-slate-950/50 animate-pulse flex items-center justify-center text-xs text-slate-500" />
);

const CategoryPieChart = dynamic(
  () => import('@/components/charts/CategoryPieChart').then((mod) => mod.CategoryPieChart),
  { ssr: false, loading: ChartSkeleton },
);

const DailyBarChart = dynamic(
  () => import('@/components/charts/DailyBarChart').then((mod) => mod.DailyBarChart),
  { ssr: false, loading: ChartSkeleton },
);

interface DashboardClientProps {
  initialSummary: any | null;
}

export function DashboardClient({ initialSummary }: DashboardClientProps) {
  const today = getTodayIST();
  const currentMonthStart = format(startOfMonth(new Date(today + 'T00:00:00')), 'yyyy-MM-dd');
  const currentMonthEnd = format(endOfMonth(new Date(today + 'T00:00:00')), 'yyyy-MM-dd');

  const [fromDate, setFromDate] = useState<string>(currentMonthStart);
  const [toDate, setToDate] = useState<string>(currentMonthEnd);
  const [activeTab, setActiveTab] = useState<'this-month' | 'last-month' | 'this-year' | 'custom'>('this-month');
  const [summary, setSummary] = useState<any | null>(initialSummary);
  const [loading, setLoading] = useState<boolean>(!initialSummary);
  const [exporting, setExporting] = useState<boolean>(false);
  const didHydrateRef = useRef(false);

  const fetchSummary = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ from: fromDate, to: toDate });
      const res = await fetch(`/api/summary?${params.toString()}`, { signal });
      const json = await res.json();
      if (json.data) {
        setSummary(json.data);
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      console.error('Failed to load dashboard summary', err);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    if (!didHydrateRef.current) {
      didHydrateRef.current = true;
      return;
    }
    const controller = new AbortController();
    fetchSummary(controller.signal);
    return () => controller.abort();
  }, [fetchSummary]);

  const handleExportCsv = () => {
    setExporting(true);
    window.location.href = `/api/export?from=${fromDate}&to=${toDate}`;
    setTimeout(() => setExporting(false), 2000);
  };

  const handleQuickPeriodSelect = (type: 'this-month' | 'last-month' | 'this-year') => {
    setActiveTab(type);
    const todayDate = new Date(today + 'T00:00:00');
    if (type === 'this-month') {
      setFromDate(format(startOfMonth(todayDate), 'yyyy-MM-dd'));
      setToDate(format(endOfMonth(todayDate), 'yyyy-MM-dd'));
    } else if (type === 'last-month') {
      const targetDate = subMonths(todayDate, 1);
      setFromDate(format(startOfMonth(targetDate), 'yyyy-MM-dd'));
      setToDate(format(endOfMonth(targetDate), 'yyyy-MM-dd'));
    } else if (type === 'this-year') {
      setFromDate(format(startOfYear(todayDate), 'yyyy-MM-dd'));
      setToDate(format(endOfMonth(todayDate), 'yyyy-MM-dd'));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white flex items-center gap-2">
            <PieIcon className="h-6 w-6 text-brand-400" /> Spending Analytics
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Visual insights, category breakdown & spending trends
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto justify-between sm:justify-end">
          {/* Preset Tabs */}
          <div className="flex items-center p-1 rounded-2xl bg-slate-900 border border-slate-800">
            <button
              type="button"
              onClick={() => handleQuickPeriodSelect('this-month')}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all ${
                activeTab === 'this-month'
                  ? 'bg-brand-500/20 text-brand-300 border border-brand-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              This Month
            </button>
            <button
              type="button"
              onClick={() => handleQuickPeriodSelect('last-month')}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all ${
                activeTab === 'last-month'
                  ? 'bg-brand-500/20 text-brand-300 border border-brand-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Last Month
            </button>
          </div>

          <Button
            onClick={handleExportCsv}
            disabled={exporting}
            size="sm"
            className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-200 font-bold text-xs rounded-xl"
          >
            <Download className="h-3.5 w-3.5" />
            {exporting ? 'Exporting...' : 'Export'}
          </Button>
        </div>
      </div>

      {/* Date Range Selector */}
      <div className="p-3.5 rounded-2xl border border-slate-800/90 bg-slate-950/70 backdrop-blur-md flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400 shadow-sm">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-brand-400 shrink-0" />
          <span className="font-semibold text-slate-300">Custom Date Range:</span>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setActiveTab('custom');
            }}
            className="bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1 text-slate-200 text-xs focus:outline-none focus:border-brand-500"
          />
          <span>to</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setActiveTab('custom');
            }}
            className="bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1 text-slate-200 text-xs focus:outline-none focus:border-brand-500"
          />
        </div>
      </div>

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3 text-slate-500">
          <Loader2 className="h-8 w-8 animate-spin text-brand-500" />
          <span className="text-sm font-medium">Calculating analytics...</span>
        </div>
      ) : summary ? (
        <>
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="p-4 sm:p-5 rounded-2xl border border-red-500/20 bg-slate-950/70 space-y-1.5 shadow-md">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
                <span>Total Spent</span>
                <div className="h-7 w-7 rounded-lg bg-red-500/10 flex items-center justify-center text-red-400">
                  <TrendingDown className="h-4 w-4" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl font-black text-red-400">
                {formatINR(summary.totalExpense)}
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl border border-emerald-500/20 bg-slate-950/70 space-y-1.5 shadow-md">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
                <span>Total Income</span>
                <div className="h-7 w-7 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400">
                  <TrendingUp className="h-4 w-4" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl font-black text-emerald-400">
                {formatINR(summary.totalIncome)}
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl border border-brand-500/20 bg-slate-950/70 space-y-1.5 shadow-md">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
                <span>Net Savings</span>
                <div className="h-7 w-7 rounded-lg bg-brand-500/10 flex items-center justify-center text-brand-400">
                  <Wallet className="h-4 w-4" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl font-black text-white">
                {formatINR(summary.netBalance)}
              </div>
            </div>
          </div>

          {/* Charts Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Category Donut Chart */}
            <div className="p-4 sm:p-5 rounded-2xl border border-slate-800/90 bg-slate-950/70 backdrop-blur-md space-y-4 shadow-xl">
              <div className="flex items-center justify-between">
                <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                  <PieIcon className="h-4 w-4 text-brand-400" /> Category Breakdown
                </h3>
              </div>
              <CategoryPieChart data={summary.byCategory} />
            </div>

            {/* Daily Bar Chart */}
            <div className="p-4 sm:p-5 rounded-2xl border border-slate-800/90 bg-slate-950/70 backdrop-blur-md space-y-4 shadow-xl">
              <div className="flex items-center justify-between">
                <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-brand-400" /> Daily Spending Trend
                </h3>
              </div>
              <DailyBarChart data={summary.byDay} />
            </div>
          </div>

          {/* Category Breakdown Progress Bars */}
          <div className="p-4 sm:p-5 rounded-2xl border border-slate-800/90 bg-slate-950/70 backdrop-blur-md space-y-4 shadow-xl">
            <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-brand-400" /> Expense Category Share
            </h3>
            {summary.byCategory.length === 0 ? (
              <p className="text-xs text-slate-500">No expenses recorded in this period.</p>
            ) : (
              <div className="space-y-3">
                {summary.byCategory.map((cat: any) => (
                  <div key={cat.slug} className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800/80 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="h-3 w-3 rounded-full shrink-0 shadow-sm" style={{ backgroundColor: cat.color || '#22c55e' }} />
                        <span className="text-sm font-bold text-white">{cat.name}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-black px-2 py-0.5 rounded-md bg-slate-950 text-slate-300 border border-slate-800">
                          {cat.percentage}%
                        </span>
                        <span className="text-sm font-black text-white">{formatINR(cat.amount)}</span>
                      </div>
                    </div>
                    {/* Visual Progress Bar */}
                    <div className="h-2 w-full rounded-full bg-slate-950 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.min(100, Math.max(2, cat.percentage))}%`,
                          backgroundColor: cat.color || '#22c55e',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}

