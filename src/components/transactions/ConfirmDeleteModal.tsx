'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import { formatINR } from '@/lib/money';
import { formatFriendlyDate } from '@/lib/dates';

interface ConfirmDeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  transaction: any;
  loading?: boolean;
}

export function ConfirmDeleteModal({
  isOpen,
  onClose,
  onConfirm,
  transaction,
  loading = false,
}: ConfirmDeleteModalProps) {
  if (!isOpen || !transaction) return null;

  const title = transaction.description || transaction.category?.name || 'Expense';
  const categoryName = transaction.subcategory?.name || transaction.category?.name || 'Uncategorized';
  const isIncome = transaction.type === 'income';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden p-5 sm:p-6 space-y-4">
        {/* Mobile Swipe Handle Pill */}
        <div className="w-12 h-1 bg-slate-700/60 rounded-full mx-auto -mt-1 mb-1 sm:hidden" />
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 shrink-0">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Delete Transaction?</h3>
              <p className="text-xs text-slate-400">
                This item will be soft-deleted. You can restore it anytime.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={loading}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/80 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-sm font-semibold text-white">{title}</span>
            <span className={`text-sm font-bold shrink-0 ${isIncome ? 'text-emerald-400' : 'text-red-400'}`}>
              {isIncome ? '+' : '-'}{formatINR(transaction.amount)}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>{categoryName}</span>
            <span>•</span>
            <span>{formatFriendlyDate(transaction.occurred_on)}</span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button variant="ghost" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? (
              <span className="flex items-center gap-1.5">
                <Loader2 className="h-4 w-4 animate-spin" /> Deleting...
              </span>
            ) : (
              'Delete Transaction'
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
