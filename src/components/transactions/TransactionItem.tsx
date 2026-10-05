'use client';

import React from 'react';
import { formatINR } from '@/lib/money';
import { formatFriendlyDate } from '@/lib/dates';
import { DEFAULT_CATEGORIES } from '@/lib/categories-default';
import {
  Utensils,
  Car,
  ShoppingBag,
  FileText,
  Film,
  HeartPulse,
  GraduationCap,
  Gift,
  Users,
  CreditCard,
  TrendingUp,
  Briefcase,
  Mic,
  Edit2,
  Trash2,
  Tag,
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

export function TransactionItem({ transaction, onEdit, onDelete }: TransactionItemProps) {
  const isIncome = transaction.type === 'income';
  const inferredCategory = !transaction.category
    ? inferCategoryFromDescription(transaction.description, transaction.type)
    : null;
  const categoryName = transaction.subcategory?.name || transaction.category?.name || inferredCategory?.name || 'Uncategorized';
  const categorySlug = transaction.category?.slug || inferredCategory?.parentSlug || '';
  const IconComponent = CATEGORY_ICON_MAP[categorySlug] || Tag;

  return (
    <div className="flex items-center justify-between p-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 hover:bg-slate-900 transition-all group">
      <div className="flex items-center gap-3.5 min-w-0">
        {/* Category Icon Badge */}
        <div
          className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 shadow-md ${
            isIncome
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
              : 'bg-slate-800 text-slate-200 border border-slate-700/60'
          }`}
        >
          <IconComponent className="h-5 w-5" />
        </div>

        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-white text-sm truncate">
              {transaction.description || categoryName}
            </span>
            {transaction.source === 'voice' && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-brand-500/10 text-brand-400 border border-brand-500/20">
                <Mic className="h-2.5 w-2.5" /> Voice
              </span>
            )}
            {transaction.payment_method && (
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 uppercase tracking-wider">
                {transaction.payment_method}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>{categoryName}</span>
            <span>•</span>
            <span>{formatFriendlyDate(transaction.occurred_on)}</span>
            {transaction.merchant && (
              <>
                <span>•</span>
                <span className="text-slate-300 font-medium">{transaction.merchant}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Right Side: Amount & Action Buttons */}
      <div className="flex items-center gap-4 shrink-0">
        <div className="text-right">
          <div
            className={`text-base font-extrabold ${
              isIncome ? 'text-emerald-400' : 'text-slate-100'
            }`}
          >
            {isIncome ? '+' : '-'}{formatINR(transaction.amount)}
          </div>
        </div>

        {/* Hover Action Buttons */}
        <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
          <button
            onClick={() => onEdit(transaction)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            title="Edit expense"
          >
            <Edit2 className="h-4 w-4" />
          </button>
          <button
            onClick={() => onDelete(transaction.id)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
            title="Delete expense"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
