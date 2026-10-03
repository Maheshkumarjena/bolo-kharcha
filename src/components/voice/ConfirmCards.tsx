'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { formatINR } from '@/lib/money';
import { Check, X, Edit3, Sparkles, Volume2, Save, AlertCircle, HelpCircle } from 'lucide-react';

interface ConfirmCardsProps {
  transcript: string;
  initialItems: any[];
  categories: any[];
  needsClarification: string | null;
  onSaveAll: (items: any[]) => Promise<void>;
  onCancel: () => void;
  onReplyClarification?: (replyText: string) => Promise<void>;
}

export function ConfirmCards({
  transcript,
  initialItems,
  categories,
  needsClarification,
  onSaveAll,
  onCancel,
  onReplyClarification,
}: ConfirmCardsProps) {
  const [items, setItems] = useState<any[]>(initialItems);
  const [clarificationReply, setClarificationReply] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const parentCategories = categories.filter((c) => !c.parent_id);

  const handleItemChange = (index: number, field: string, value: any) => {
    setItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const handleRemoveItem = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    if (items.length === 0) {
      setErrorMsg('No items to save');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      await onSaveAll(items);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save items');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 w-full max-w-xl mx-auto animate-in fade-in duration-300">
      {/* Transcript Header Banner */}
      <div className="p-4 rounded-2xl border border-brand-500/30 bg-brand-500/10 backdrop-blur-md space-y-1.5">
        <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-brand-400">
          <span className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" /> Heard Transcript
          </span>
          <span className="text-[10px] text-slate-400 font-normal">
            {items.length} {items.length === 1 ? 'item' : 'items'} detected
          </span>
        </div>
        <p className="text-base font-semibold text-white italic">"{transcript}"</p>
      </div>

      {/* Clarification Alert Box if AI needs info */}
      {needsClarification && (
        <div className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 space-y-3">
          <div className="flex items-center gap-2 text-amber-400 text-sm font-bold">
            <HelpCircle className="h-5 w-5" />
            <span>AI Clarification:</span>
          </div>
          <p className="text-sm text-amber-200">{needsClarification}</p>

          {onReplyClarification && (
            <div className="flex gap-2 pt-1">
              <Input
                type="text"
                placeholder="Reply with amount or note..."
                value={clarificationReply}
                onChange={(e) => setClarificationReply(e.target.value)}
                className="bg-slate-900 border-amber-500/40 text-sm"
              />
              <Button
                size="sm"
                onClick={() => {
                  if (clarificationReply.trim()) {
                    onReplyClarification(clarificationReply.trim());
                    setClarificationReply('');
                  }
                }}
              >
                Reply
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Error Message */}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Item Cards */}
      <div className="space-y-4">
        {items.map((item, index) => {
          const selectedParent = parentCategories.find((c) => c.id === item.category_id || c.slug === item.category_slug);
          const availableSubcategories = selectedParent ? categories.filter((c) => c.parent_id === selectedParent.id) : [];

          return (
            <Card key={index} className="border-slate-800 bg-slate-900/90 shadow-xl overflow-hidden relative group">
              <button
                type="button"
                onClick={() => handleRemoveItem(index)}
                className="absolute top-3 right-3 p-1 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors z-10"
                title="Remove expense"
              >
                <X className="h-4 w-4" />
              </button>

              <CardContent className="p-5 space-y-4">
                <div className="flex items-center justify-between gap-3 pr-6">
                  {/* Amount & Type Input */}
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-bold text-slate-400">₹</span>
                    <Input
                      type="number"
                      step="0.01"
                      value={item.amount}
                      onChange={(e) => handleItemChange(index, 'amount', parseFloat(e.target.value) || 0)}
                      className="w-32 font-black text-xl text-brand-400 bg-slate-950 border-slate-800"
                    />
                  </div>

                  {/* Type Selector */}
                  <div className="flex items-center p-0.5 rounded-xl bg-slate-950 border border-slate-800">
                    <button
                      type="button"
                      onClick={() => handleItemChange(index, 'type', 'expense')}
                      className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                        item.type === 'expense' ? 'bg-red-500/20 text-red-400' : 'text-slate-400'
                      }`}
                    >
                      Expense
                    </button>
                    <button
                      type="button"
                      onClick={() => handleItemChange(index, 'type', 'income')}
                      className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                        item.type === 'income' ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-400'
                      }`}
                    >
                      Income
                    </button>
                  </div>
                </div>

                {/* Description & Category */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-medium text-slate-400 block mb-1">Description</label>
                    <Input
                      type="text"
                      value={item.description || ''}
                      onChange={(e) => handleItemChange(index, 'description', e.target.value)}
                      placeholder="e.g. Breakfast, Chai"
                      className="bg-slate-950 border-slate-800"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-medium text-slate-400 block mb-1">Category</label>
                    <select
                      value={item.category_id || ''}
                      onChange={(e) => {
                        const selectedId = e.target.value;
                        const catObj = categories.find((c) => c.id === selectedId);
                        handleItemChange(index, 'category_id', selectedId);
                        handleItemChange(index, 'category_slug', catObj?.slug || 'other-expense');
                        handleItemChange(index, 'subcategory_id', null);
                      }}
                      className="h-11 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 text-sm text-slate-100 focus:outline-none"
                    >
                      <option value="">Select Category</option>
                      {parentCategories
                        .filter((c) => c.kind === item.type)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                {/* Date & Payment Method */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-medium text-slate-400 block mb-1">Date (IST)</label>
                    <Input
                      type="date"
                      value={item.date}
                      onChange={(e) => handleItemChange(index, 'date', e.target.value)}
                      className="bg-slate-950 border-slate-800"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-medium text-slate-400 block mb-1">Payment Method</label>
                    <select
                      value={item.payment_method || ''}
                      onChange={(e) => handleItemChange(index, 'payment_method', e.target.value || null)}
                      className="h-11 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 text-sm text-slate-100 focus:outline-none"
                    >
                      <option value="">None / Not specified</option>
                      <option value="upi">UPI / GPay / Paytm</option>
                      <option value="cash">Cash</option>
                      <option value="card">Card</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Save All Footer Actions */}
      <div className="flex items-center justify-between gap-4 pt-4 border-t border-slate-800">
        <Button variant="ghost" onClick={onCancel} disabled={saving}>
          Discard
        </Button>
        <Button onClick={handleSave} disabled={saving || items.length === 0} className="px-8 shadow-lg shadow-brand-500/20">
          <Save className="h-4 w-4 mr-2" /> {saving ? 'Saving...' : `Save ${items.length} Expenses`}
        </Button>
      </div>
    </div>
  );
}
