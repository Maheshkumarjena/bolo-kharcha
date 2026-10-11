'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Sparkles, Save, AlertCircle, HelpCircle, Send, Loader2, Plus, X, Camera, ChevronDown, Receipt } from 'lucide-react';
import { DEFAULT_CATEGORIES } from '@/lib/categories-default';

interface ConfirmCardsProps {
  transcript: string;
  initialItems: any[];
  categories: any[];
  needsClarification: string | null;
  onSaveAll: (items: any[]) => Promise<void>;
  onCancel: () => void;
  onReplyClarification?: (replyText: string) => Promise<void>;
  sourceType?: 'voice' | 'receipt';
}

export function ConfirmCards({
  transcript,
  initialItems,
  categories,
  needsClarification,
  onSaveAll,
  onCancel,
  onReplyClarification,
  sourceType = 'voice',
}: ConfirmCardsProps) {
  const [items, setItems] = useState<any[]>(initialItems);
  const [clarificationReply, setClarificationReply] = useState('');
  const [saving, setSaving] = useState(false);
  const [replying, setReplying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Sync state whenever initialItems prop changes
  useEffect(() => {
    setItems(initialItems);
  }, [initialItems]);

  const allCategories = useMemo(() => {
    const list = categories && categories.length > 0 ? [...categories] : [...DEFAULT_CATEGORIES];
    const existingSlugs = new Set(list.map((c) => c.slug));
    DEFAULT_CATEGORIES.forEach((defCat) => {
      if (!existingSlugs.has(defCat.slug)) {
        list.push(defCat);
      }
    });
    return list;
  }, [categories]);

  const parentCategories = useMemo(() => {
    return allCategories.filter((c) => !c.parent_id);
  }, [allCategories]);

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

  const handleAddManualItem = () => {
    const defaultParent = parentCategories[0];
    setItems((prev) => [
      ...prev,
      {
        type: 'expense',
        amount: 0,
        category_id: defaultParent?.id || null,
        category_slug: defaultParent?.slug || 'other-expense',
        subcategory_id: null,
        subcategory_slug: null,
        description: '',
        date: new Date().toISOString().split('T')[0],
        payment_method: 'upi',
      },
    ]);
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

  const handleReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clarificationReply.trim() || replying || !onReplyClarification) return;

    setReplying(true);
    setErrorMsg(null);
    try {
      await onReplyClarification(clarificationReply.trim());
      setClarificationReply('');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to submit clarification reply');
    } finally {
      setReplying(false);
    }
  };

  return (
    <div className="space-y-6 w-full max-w-xl mx-auto animate-in fade-in duration-300">
      {/* Transcript or Receipt Header Banner */}
      <div className={`p-4 rounded-2xl border backdrop-blur-md space-y-1.5 ${
        sourceType === 'receipt'
          ? 'border-emerald-500/30 bg-emerald-500/10'
          : 'border-brand-500/30 bg-brand-500/10'
      }`}>
        <div className={`flex items-center justify-between text-xs font-bold uppercase tracking-wider ${
          sourceType === 'receipt' ? 'text-emerald-400' : 'text-brand-400'
        }`}>
          <span className="flex items-center gap-1.5">
            {sourceType === 'receipt' ? (
              <>
                <Camera className="h-3.5 w-3.5" /> Scanned Receipt
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" /> Heard Transcript
              </>
            )}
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
            <form onSubmit={handleReplySubmit} className="flex gap-2 pt-1">
              <Input
                type="text"
                placeholder="Reply with amount or note (e.g. '40 rupees for notebook')..."
                value={clarificationReply}
                onChange={(e) => setClarificationReply(e.target.value)}
                disabled={replying}
                className="bg-slate-900 border-amber-500/40 text-sm text-white placeholder:text-slate-500"
              />
              <Button
                type="submit"
                size="sm"
                disabled={replying || !clarificationReply.trim()}
                className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold shrink-0"
              >
                {replying ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> Replying...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4 mr-1.5" /> Reply
                  </>
                )}
              </Button>
            </form>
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
        {items.length === 0 ? (
          <div className="p-6 text-center border border-dashed border-slate-800 rounded-2xl space-y-3 bg-slate-900/40">
            <p className="text-xs text-slate-400">No structured expense items extracted yet.</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddManualItem}
              className="border-slate-700 text-slate-300 hover:bg-slate-800"
            >
              <Plus className="h-4 w-4 mr-1.5" /> Add Expense Manually
            </Button>
          </div>
        ) : (
          items.map((item, index) => {
            const selectedCategoryObj =
              allCategories.find(
                (c) => (item.category_id && c.id === item.category_id) || (item.category_slug && c.slug === item.category_slug)
              ) ||
              allCategories.find(
                (c) => (item.subcategory_id && c.id === item.subcategory_id) || (item.subcategory_slug && c.slug === item.subcategory_slug)
              );

            let selectedParent = selectedCategoryObj
              ? selectedCategoryObj.parent_id
                ? allCategories.find((c) => c.id === selectedCategoryObj.parent_id || c.slug === selectedCategoryObj.parent_id)
                : selectedCategoryObj
              : null;

            if (!selectedParent) {
              selectedParent = parentCategories.find((c) => !c.kind || c.kind === item.type) || parentCategories[0];
            }

            const categorySelectValue = selectedParent?.id || selectedParent?.slug || '';
            const availableSubcategories = selectedParent ? allCategories.filter((c) => c.parent_id === selectedParent.id) : [];

            const selectedSubcatObj = availableSubcategories.find(
              (c) => (item.subcategory_id && c.id === item.subcategory_id) || (item.subcategory_slug && c.slug === item.subcategory_slug)
            );
            const subcategorySelectValue = selectedSubcatObj?.id || selectedSubcatObj?.slug || item.subcategory_id || item.subcategory_slug || '';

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
                        value={categorySelectValue}
                        onChange={(e) => {
                          const selectedVal = e.target.value;
                          const catObj = allCategories.find((c) => c.id === selectedVal || c.slug === selectedVal);
                          handleItemChange(index, 'category_id', catObj?.id || null);
                          handleItemChange(index, 'category_slug', catObj?.slug || selectedVal || 'other-expense');
                          handleItemChange(index, 'subcategory_id', null);
                          handleItemChange(index, 'subcategory_slug', null);
                        }}
                        className="h-11 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 text-sm text-slate-100 focus:outline-none"
                      >
                        <option value="">Select Category</option>
                        {parentCategories
                          .filter((c) => !c.kind || c.kind === item.type)
                          .map((c) => (
                            <option key={c.id || c.slug} value={c.id || c.slug}>
                              {c.name}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>

                  {/* Subcategory (if available) & Payment Method */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {availableSubcategories.length > 0 ? (
                      <div>
                        <label className="text-[11px] font-medium text-slate-400 block mb-1">Subcategory</label>
                        <select
                          value={subcategorySelectValue}
                          onChange={(e) => {
                            const subVal = e.target.value;
                            const subObj = availableSubcategories.find((c) => c.id === subVal || c.slug === subVal);
                            handleItemChange(index, 'subcategory_id', subObj?.id || null);
                            handleItemChange(index, 'subcategory_slug', subObj?.slug || subVal || null);
                          }}
                          className="h-11 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 text-sm text-slate-100 focus:outline-none"
                        >
                          <option value="">Select Subcategory (Optional)</option>
                          {availableSubcategories.map((sub) => (
                            <option key={sub.id || sub.slug} value={sub.id || sub.slug}>
                              {sub.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <div>
                        <label className="text-[11px] font-medium text-slate-400 block mb-1">Date (IST)</label>
                        <Input
                          type="date"
                          value={item.date}
                          onChange={(e) => handleItemChange(index, 'date', e.target.value)}
                          className="bg-slate-950 border-slate-800"
                        />
                      </div>
                    )}

                    <div>
                      <label className="text-[11px] font-medium text-slate-400 block mb-1">Payment Method</label>
                      <select
                        value={item.payment_method || 'upi'}
                        onChange={(e) => handleItemChange(index, 'payment_method', e.target.value || 'upi')}
                        className="h-11 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 text-sm text-slate-100 focus:outline-none"
                      >
                        <option value="upi">UPI / GPay / Paytm</option>
                        <option value="cash">Cash</option>
                        <option value="card">Card</option>
                        <option value="netbanking">Net Banking</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                  </div>

                  {availableSubcategories.length > 0 && (
                    <div>
                      <label className="text-[11px] font-medium text-slate-400 block mb-1">Date (IST)</label>
                      <Input
                        type="date"
                        value={item.date}
                        onChange={(e) => handleItemChange(index, 'date', e.target.value)}
                        className="bg-slate-950 border-slate-800"
                      />
                    </div>
                  )}

                  {/* Line Items Breakdown from Scanned Receipt */}
                  {item.items_breakdown && item.items_breakdown.length > 0 && (
                    <div className="pt-3 border-t border-slate-800/80 mt-2 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        <span className="flex items-center gap-1.5 text-brand-400">
                          <Receipt className="h-3.5 w-3.5" /> Itemized Bill Breakdown
                        </span>
                        <span>{item.items_breakdown.length} items</span>
                      </div>
                      <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-800/60 bg-slate-950/80 p-2.5 space-y-1.5 text-xs">
                        {item.items_breakdown.map((lineItem: any, lIndex: number) => (
                          <div key={lIndex} className="flex justify-between items-center text-slate-300">
                            <span className="truncate pr-2">
                              {lineItem.quantity > 1 ? `${lineItem.quantity}x ` : ''}
                              {lineItem.name}
                            </span>
                            <span className="font-mono text-emerald-400 shrink-0 font-medium">
                              {lineItem.price > 0 ? `₹${lineItem.price}` : ''}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Save All Footer Actions */}
      <div className="sticky bottom-[calc(4.5rem+max(0.6rem,env(safe-area-inset-bottom)))] md:bottom-0 z-30 flex items-center justify-between gap-3 pt-3.5 pb-3 sm:pb-0 border-t border-slate-800 bg-slate-950/95 backdrop-blur-xl -mx-4 px-4 sm:mx-0 sm:bg-transparent">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={onCancel} disabled={saving || replying} className="text-slate-400 text-xs">
            Discard
          </Button>
          {items.length > 0 && (
            <Button variant="outline" size="sm" onClick={handleAddManualItem} className="border-slate-800 text-xs">
              <Plus className="h-3.5 w-3.5 mr-1" /> Add
            </Button>
          )}
        </div>

        <Button onClick={handleSave} disabled={saving || replying || items.length === 0} className="px-5 bg-gradient-to-r from-brand-500 to-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/20 font-black text-xs sm:text-sm">
          <Save className="h-4 w-4 mr-1.5" /> {saving ? 'Saving...' : `Save ${items.length} ${items.length === 1 ? 'Expense' : 'Expenses'}`}
        </Button>
      </div>

    </div>
  );
}
