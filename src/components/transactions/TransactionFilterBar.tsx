'use client';

import React from 'react';
import { Input } from '@/components/ui/input';
import { Search, Filter, RotateCcw } from 'lucide-react';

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

  return (
    <div className="p-4 rounded-2xl border border-slate-800 bg-slate-900/60 backdrop-blur-md space-y-3">
      <div className="flex flex-col sm:flex-row gap-3">
        {/* Search Box */}
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
          <Input
            type="text"
            placeholder="Search description, note..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Type Select */}
        <select
          value={type}
          onChange={(e) => onTypeChange(e.target.value)}
          className="h-11 rounded-xl border border-slate-800 bg-slate-950 px-3 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
        >
          <option value="">All Types</option>
          <option value="expense">Expenses Only</option>
          <option value="income">Income Only</option>
        </select>

        {/* Category Select */}
        <select
          value={category}
          onChange={(e) => onCategoryChange(e.target.value)}
          className="h-11 rounded-xl border border-slate-800 bg-slate-950 px-3 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500 max-w-[180px]"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/60">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Filter className="h-3.5 w-3.5" />
          <span>Date range:</span>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => onFromDateChange(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-slate-200 text-xs"
          />
          <span>to</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => onToDateChange(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-slate-200 text-xs"
          />
        </div>

        <div className="flex items-center gap-2">
          {/* Payment method selector */}
          <select
            value={payment}
            onChange={(e) => onPaymentChange(e.target.value)}
            className="h-8 rounded-lg border border-slate-800 bg-slate-950 px-2 text-xs text-slate-200 focus:outline-none"
          >
            <option value="">All Payment Modes</option>
            <option value="upi">UPI</option>
            <option value="cash">Cash</option>
            <option value="card">Card</option>
            <option value="other">Other</option>
          </select>

          {isFiltered && (
            <button
              onClick={onReset}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition-colors"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
