'use client';

import React from 'react';
import { formatINR } from '@/lib/money';
import { formatFriendlyDate } from '@/lib/dates';
import { DEFAULT_CATEGORIES } from '@/lib/categories-default';
import { findBestCategoryMatch } from '@/lib/category-matcher';
import {
  Briefcase,
  Car,
  CreditCard,
  Edit2,
  FileText,
  Film,
  Gift,
  GraduationCap,
  HeartPulse,
  Mic,
  ShoppingBag,
  Tag,
  Trash2,
  TrendingUp,
  Users,
  Utensils,
} from 'lucide-react';

interface TransactionItemProps {
  transaction: any;
  onEdit: (tx: any) => void;
  onDelete: (id: string, tx?: any) => void;
}

const CATEGORY_ICON_MAP: Record<string, React.ElementType> = {
  food: Utensils,
  transport: Car,
  shopping: ShoppingBag,
  'bills-utilities': FileText,
  entertainment: Film,
  'health-medical': HeartPulse,
  education: GraduationCap,
  'gifts-donations': Gift,
  family: Users,
  'emi-loans': CreditCard,
  investments: TrendingUp,
  salary: Briefcase,
};

function inferCategoryFromDescription(description: string | null | undefined, type: 'expense' | 'income') {
  const match = findBestCategoryMatch(description, DEFAULT_CATEGORIES, type);
  if (!match) return null;

  return {
    name: match.subcategory?.name || match.category.name,
    parentSlug: match.category.slug,
  };
}

export const TransactionItem = React.memo(function TransactionItem({ transaction, onEdit, onDelete }: TransactionItemProps) {
  const isIncome = transaction.type === 'income';
  const inferredCategory = !transaction.category
    ? inferCategoryFromDescription(transaction.description, transaction.type)
    : null;
  const categoryName = transaction.subcategory?.name || transaction.category?.name || inferredCategory?.name || 'Uncategorized';
  const categorySlug = transaction.category?.slug || inferredCategory?.parentSlug || '';
  const IconComponent = CATEGORY_ICON_MAP[categorySlug] || Tag;

  return (
    <div className="group flex items-center justify-between rounded-2xl border border-slate-800/80 bg-slate-950/50 p-3.5 transition-all hover:border-slate-700 hover:bg-slate-900/60 shadow-sm">
      <div className="flex min-w-0 items-center gap-3">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
            isIncome
              ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400 shadow-sm shadow-emerald-500/10'
              : 'border-slate-800 bg-slate-900 text-slate-300'
          }`}
        >
          <IconComponent className="h-5 w-5" />
        </div>

        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="truncate text-sm font-bold text-white max-w-[150px] sm:max-w-[220px]">
              {transaction.description || categoryName}
            </span>
            {transaction.source === 'voice' && (
              <span className="inline-flex items-center gap-0.5 rounded-md border border-brand-500/20 bg-brand-500/10 px-1.5 py-0.5 text-[9px] font-black text-brand-300 uppercase">
                <Mic className="h-2.5 w-2.5" /> Voice
              </span>
            )}
            {transaction.payment_method && (
              <span className="rounded-md bg-slate-900/80 border border-slate-800 px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-slate-400">
                {transaction.payment_method}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-slate-400 truncate">
            <span className="font-medium text-slate-300">{categoryName}</span>
            <span>•</span>
            <span>{formatFriendlyDate(transaction.occurred_on)}</span>
            {transaction.merchant && (
              <>
                <span>•</span>
                <span className="truncate text-slate-400">{transaction.merchant}</span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3 pl-2">
        <div className={`text-sm sm:text-base font-black ${isIncome ? 'text-emerald-400' : 'text-slate-100'}`}>
          {isIncome ? '+' : '-'}{formatINR(transaction.amount)}
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit(transaction);
            }}
            className="rounded-xl p-2 text-slate-400 transition-all hover:bg-slate-800 hover:text-white active:scale-90"
            title="Edit expense"
            aria-label="Edit expense"
          >
            <Edit2 className="h-4 w-4" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete(transaction.id, transaction);
            }}
            className="rounded-xl p-2 text-slate-400 transition-all hover:bg-red-500/15 hover:text-red-400 active:scale-90"
            title="Delete expense"
            aria-label="Delete expense"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
});

