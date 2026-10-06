'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import dynamic from 'next/dynamic';
import { Button } from '@/components/ui/button';
import { formatINR } from '@/lib/money';
import { getTodayIST } from '@/lib/dates';
import { format, startOfMonth, endOfMonth, subMonths } from 'date-fns';
import {
  PieChart as PieIcon,
  BarChart3,
  Download,
  Calendar,
  TrendingDown,
  TrendingUp,
  Wallet,
  Sparkles,
  Loader2,
} from 'lucide-react';

const ChartSkeleton = () => (
  <div className="h-[300px] w-full rounded-xl border border-slate-800 bg-slate-950/50 animate-pulse" />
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

  const handleQuickMonthSelect = (monthsAgo: number) => {
    const targetDate = subMonths(new Date(today + 'T00:00:00'), monthsAgo);
    setFromDate(format(startOfMonth(targetDate), 'yyyy-MM-dd'));
    setToDate(format(endOfMonth(targetDate), 'yyyy-MM-dd'));
  };

  return (
    <div className="space-y-6">
      {/* Dashboard Top Bar & Month Selector */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <PieIcon className="h-6 w-6 text-brand-400" /> Spending Analytics
          </h1>
          <p className="text-sm text-slate-400">
            Visual insights, category breakdown & spending trends
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleQuickMonthSelect(0)}
            className="text-xs"
          >
            This Month
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleQuickMonthSelect(1)}
            className="text-xs"
          >
            Last Month
          </Button>
          <Button
            onClick={handleExportCsv}
            disabled={exporting}
            className="flex items-center gap-2 shadow-lg shadow-brand-500/20"
          >
            <Download className="h-4 w-4" />
            {exporting ? 'Exporting...' : 'Export CSV'}
          </Button>
        </div>
      </div>

      {/* Date Range Selector */}
      <div className="p-3.5 rounded-2xl border border-slate-800 bg-slate-900/60 backdrop-blur-md flex flex-wrap items-center gap-3 text-xs text-slate-400">
        <Calendar className="h-4 w-4 text-brand-400" />
        <span>Custom Range:</span>
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-slate-200 text-xs"
        />
        <span>to</span>
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-slate-200 text-xs"
        />
      </div>

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3 text-slate-500">
          <Loader2 className="h-8 w-8 animate-spin text-brand-500" />
          <span className="text-sm font-medium">Calculating analytics...</span>
        </div>
      ) : summary ? (
        <>
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl border border-red-500/20 bg-slate-900/80 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
                <span>Total Spent</span>
                <TrendingDown className="h-4 w-4 text-red-400" />
              </div>
              <div className="text-3xl font-extrabold text-red-400">
                {formatINR(summary.totalExpense)}
              </div>
            </div>

            <div className="p-5 rounded-2xl border border-emerald-500/20 bg-slate-900/80 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
                <span>Total Income</span>
                <TrendingUp className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="text-3xl font-extrabold text-emerald-400">
                {formatINR(summary.totalIncome)}
              </div>
            </div>

            <div className="p-5 rounded-2xl border border-brand-500/20 bg-slate-900/80 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
                <span>Net Savings</span>
                <Wallet className="h-4 w-4 text-brand-400" />
              </div>
              <div className="text-3xl font-extrabold text-white">
                {formatINR(summary.netBalance)}
              </div>
            </div>
          </div>

          {/* Charts Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Category Donut Chart */}
            <div className="p-5 rounded-2xl border border-slate-800 bg-slate-900/60 backdrop-blur-md space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <PieIcon className="h-4 w-4 text-brand-400" /> Category Distribution
                </h3>
              </div>
              <CategoryPieChart data={summary.byCategory} />
            </div>

            {/* Daily Bar Chart */}
            <div className="p-5 rounded-2xl border border-slate-800 bg-slate-900/60 backdrop-blur-md space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-brand-400" /> Daily Spending Trend
                </h3>
              </div>
              <DailyBarChart data={summary.byDay} />
            </div>
          </div>

          {/* Category Breakdown Table */}
          <div className="p-5 rounded-2xl border border-slate-800 bg-slate-900/60 backdrop-blur-md space-y-4">
            <h3 className="text-base font-bold text-white">Category Spending Breakdown</h3>
            {summary.byCategory.length === 0 ? (
              <p className="text-xs text-slate-500">No expenses recorded in this period.</p>
            ) : (
              <div className="space-y-3">
                {summary.byCategory.map((cat: any) => (
                  <div key={cat.slug} className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800/80">
                    <div className="flex items-center gap-3">
                      <div className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                      <span className="text-sm font-semibold text-white">{cat.name}</span>
                    </div>
                    <div className="flex items-center gap-4 text-sm font-bold">
                      <span className="text-slate-400 text-xs font-normal">{cat.percentage}%</span>
                      <span className="text-slate-100">{formatINR(cat.amount)}</span>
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
