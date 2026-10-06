'use client';

import React from 'react';
import { formatINR } from '@/lib/money';
import { formatFriendlyDate } from '@/lib/dates';
import { DEFAULT_CATEGORIES } from '@/lib/categories-default';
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
  onDelete: (id: string) => void;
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
  const text = (description || '').toLowerCase().trim();
  if (!text) return null;

  let bestMatch: any = null;
  let bestScore = 0;

  for (const category of DEFAULT_CATEGORIES) {
    if (category.kind !== type) continue;

    let score = 0;
    const name = category.name.toLowerCase();
    const slug = category.slug.toLowerCase();

    if (text === name || text === slug) {
      score += 100;
    } else if (text.includes(name) || text.includes(slug)) {
      score += 50;
    } else if (name.includes(text) || slug.includes(text)) {
      score += 30;
    }

    for (const keyword of category.keywords || []) {
      const normalizedKeyword = keyword.toLowerCase();
      if (text === normalizedKeyword) {
        score += 90;
      } else if (text.includes(normalizedKeyword) || normalizedKeyword.includes(text)) {
        score += 40;
      }
    }

    if (score > bestScore) {
      bestMatch = category;
      bestScore = score;
    }
  }

  if (!bestMatch || bestScore < 30) return null;

  const parent = bestMatch.parent_id
    ? DEFAULT_CATEGORIES.find((category) => category.id === bestMatch.parent_id)
    : bestMatch;

  return {
    name: bestMatch.parent_id ? bestMatch.name : parent?.name,
    parentSlug: parent?.slug || bestMatch.slug,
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
    <div className="group flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/35 p-3 transition-colors hover:bg-slate-900/60">
      <div className="flex min-w-0 items-center gap-3">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${
            isIncome
              ? 'border-emerald-500/15 bg-emerald-500/10 text-emerald-300'
              : 'border-slate-800 bg-slate-900 text-slate-300'
          }`}
        >
          <IconComponent className="h-[18px] w-[18px]" />
        </div>

        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-semibold text-white">
              {transaction.description || categoryName}
            </span>
            {transaction.source === 'voice' && (
              <span className="inline-flex items-center gap-1 rounded-md border border-brand-500/15 bg-brand-500/10 px-1.5 py-0.5 text-[10px] font-bold text-brand-300">
                <Mic className="h-2.5 w-2.5" /> Voice
              </span>
            )}
            {transaction.payment_method && (
              <span className="rounded-md bg-slate-900 px-1.5 py-0.5 text-[10px] font-medium uppercase text-slate-500">
                {transaction.payment_method}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>{categoryName}</span>
            <span>-</span>
            <span>{formatFriendlyDate(transaction.occurred_on)}</span>
            {transaction.merchant && (
              <>
                <span>-</span>
                <span className="font-medium text-slate-300">{transaction.merchant}</span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <div className={`text-sm font-black ${isIncome ? 'text-emerald-300' : 'text-slate-100'}`}>
          {isIncome ? '+' : '-'}{formatINR(transaction.amount)}
        </div>

        <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
          <button
            onClick={() => onEdit(transaction)}
            className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-800 hover:text-white"
            title="Edit expense"
          >
            <Edit2 className="h-4 w-4" />
          </button>
          <button
            onClick={() => onDelete(transaction.id)}
            className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-red-500/10 hover:text-red-300"
            title="Delete expense"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
});
