'use client';

import React from 'react';
import { Input } from '@/components/ui/input';
import { Search, RotateCcw, Calendar, Sparkles } from 'lucide-react';
import { getTodayIST } from '@/lib/dates';
import { format, startOfMonth, endOfMonth } from 'date-fns';

interface TransactionFilterBarProps {
  search: string;
  onSearchChange: (val: string) => void;
  type: string;
  onTypeChange: (val: string) => void;
  payment: string;
  onPaymentChange: (val: string) => void;
  category: string;
  onCategoryChange: (val: string) => void;
  categories: any[];
  fromDate: string;
  onFromDateChange: (val: string) => void;
  toDate: string;
  onToDateChange: (val: string) => void;
  onReset: () => void;
}

export function TransactionFilterBar({
  search,
  onSearchChange,
  type,
  onTypeChange,
  payment,
  onPaymentChange,
  category,
  onCategoryChange,
  categories,
  fromDate,
  onFromDateChange,
  toDate,
  onToDateChange,
  onReset,
}: TransactionFilterBarProps) {
  const isFiltered = Boolean(search || type || payment || category || fromDate || toDate);

  const today = getTodayIST();
  const monthStart = format(startOfMonth(new Date(today + 'T00:00:00')), 'yyyy-MM-dd');
  const monthEnd = format(endOfMonth(new Date(today + 'T00:00:00')), 'yyyy-MM-dd');

  const isTodayActive = fromDate === today && toDate === today;
  const isThisMonthActive = fromDate === monthStart && toDate === monthEnd;

  const handleSelectToday = () => {
    if (isTodayActive) {
      onFromDateChange('');
      onToDateChange('');
    } else {
      onFromDateChange(today);
      onToDateChange(today);
    }
  };

  const handleSelectThisMonth = () => {
    if (isThisMonthActive) {
      onFromDateChange('');
      onToDateChange('');
    } else {
      onFromDateChange(monthStart);
      onToDateChange(monthEnd);
    }
  };

  return (
    <div className="p-3.5 sm:p-4 rounded-2xl border border-slate-800/90 bg-slate-950/70 backdrop-blur-md space-y-3 shadow-xl">
      {/* Search & Main Selects Row */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            type="text"
            placeholder="Search description or note..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-10 h-11 text-sm bg-slate-900/90 border-slate-800 focus:border-brand-500 rounded-xl"
          />
        </div>

        <div className="grid grid-cols-2 sm:flex gap-2">
          {/* Type Select */}
          <select
            value={type}
            onChange={(e) => onTypeChange(e.target.value)}
            className="h-11 w-full sm:w-auto rounded-xl border border-slate-800 bg-slate-900/90 px-3 text-xs sm:text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <option value="">All Types</option>
            <option value="expense">Expenses (-)</option>
            <option value="income">Income (+)</option>
          </select>

          {/* Category Select */}
          <select
            value={category}
            onChange={(e) => onCategoryChange(e.target.value)}
            className="h-11 w-full sm:w-auto sm:max-w-[180px] rounded-xl border border-slate-800 bg-slate-900/90 px-3 text-xs sm:text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Date Presets & Custom Range Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-2.5 border-t border-slate-800/80">
        <div className="flex flex-wrap items-center gap-2">
          {/* Preset Chips */}
          <button
            type="button"
            onClick={handleSelectToday}
            className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-all active:scale-95 ${
              isTodayActive
                ? 'bg-brand-500/20 border-brand-500 text-brand-300'
                : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
            }`}
          >
            Today
          </button>
          <button
            type="button"
            onClick={handleSelectThisMonth}
            className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-all active:scale-95 ${
              isThisMonthActive
                ? 'bg-brand-500/20 border-brand-500 text-brand-300'
                : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
            }`}
          >
            This Month
          </button>

          {/* Date Range Inputs */}
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => onFromDateChange(e.target.value)}
              className="bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1 text-slate-200 text-xs focus:outline-none focus:border-brand-500"
            />
            <span>to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => onToDateChange(e.target.value)}
              className="bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1 text-slate-200 text-xs focus:outline-none focus:border-brand-500"
            />
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2 pt-1 sm:pt-0">
          <select
            value={payment}
            onChange={(e) => onPaymentChange(e.target.value)}
            className="h-9 rounded-xl border border-slate-800 bg-slate-900/90 px-3 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-brand-500"
          >
            <option value="">All Modes</option>
            <option value="upi">UPI / GPay</option>
            <option value="cash">Cash</option>
            <option value="card">Card</option>
            <option value="other">Other</option>
          </select>

          {isFiltered && (
            <button
              onClick={onReset}
              className="h-9 flex items-center gap-1.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-all active:scale-95 shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5 text-amber-400" /> Reset
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

