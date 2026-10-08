'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getTodayIST } from '@/lib/dates';
import { X, Plus, Edit2, Loader2 } from 'lucide-react';

interface CategoryOption {
  id: string;
  name: string;
  slug: string;
  kind: 'expense' | 'income';
  parent_id: string | null;
  subcategories?: CategoryOption[];
}

interface TransactionDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: any) => Promise<void>;
  categories: CategoryOption[];
  initialData?: any;
}

export function TransactionDialog({
  isOpen,
  onClose,
  onSave,
  categories,
  initialData,
}: TransactionDialogProps) {
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [amount, setAmount] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [subcategoryId, setSubcategoryId] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<string>('upi');
  const [occurredOn, setOccurredOn] = useState<string>(getTodayIST());
  const [merchant, setMerchant] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialData) {
      setType(initialData.type || 'expense');
      setAmount(initialData.amount ? String(initialData.amount) : '');
      setDescription(initialData.description || '');
      setCategoryId(initialData.category_id || '');
      setSubcategoryId(initialData.subcategory_id || '');
      setPaymentMethod(initialData.payment_method || 'upi');
      setOccurredOn(initialData.occurred_on || getTodayIST());
      setMerchant(initialData.merchant || '');
    } else {
      setType('expense');
      setAmount('');
      setDescription('');
      setCategoryId('');
      setSubcategoryId('');
      setPaymentMethod('upi');
      setOccurredOn(getTodayIST());
      setMerchant('');
    }
    setErrorMsg(null);
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const filteredCategories = categories.filter((c) => c.kind === type && !c.parent_id);
  const selectedParent = categories.find((c) => c.id === categoryId);
  const availableSubcategories = selectedParent?.subcategories || [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const numericAmount = parseFloat(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      setErrorMsg('Please enter a valid amount greater than 0');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        type,
        amount: numericAmount,
        description: description.trim() || undefined,
        category_id: categoryId || undefined,
        subcategory_id: subcategoryId || undefined,
        payment_method: paymentMethod || undefined,
        occurred_on: occurredOn,
        merchant: merchant.trim() || undefined,
        source: initialData ? initialData.source : 'manual',
      });
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save transaction');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Mobile Swipe Handle Pill */}
        <div className="w-12 h-1 bg-slate-700/60 rounded-full mx-auto my-2 shrink-0 sm:hidden" />

        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 border-b border-slate-800 bg-slate-900/50 shrink-0">
          <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
            {initialData ? <Edit2 className="h-4 sm:h-5 w-4 sm:w-5 text-brand-400" /> : <Plus className="h-4 sm:h-5 w-4 sm:w-5 text-brand-400" />}
            {initialData ? 'Edit Expense' : 'Add New Expense'}
          </h3>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 overflow-y-auto">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs">
              {errorMsg}
            </div>
          )}

          {/* Type Switcher */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-950 rounded-xl border border-slate-800">
            <button
              type="button"
              onClick={() => setType('expense')}
              className={`py-2 text-xs font-bold rounded-lg transition-all ${
                type === 'expense'
                  ? 'bg-red-500/20 text-red-400 border border-red-500/30 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Expense (-)
            </button>
            <button
              type="button"
              onClick={() => setType('income')}
              className={`py-2 text-xs font-bold rounded-lg transition-all ${
                type === 'income'
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Income (+)
            </button>
          </div>

          {/* Amount & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1">Amount (₹)</label>
              <Input
                type="number"
                step="0.01"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className="text-lg font-bold text-brand-400"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1">Date (IST)</label>
              <Input
                type="date"
                value={occurredOn}
                onChange={(e) => setOccurredOn(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Category & Subcategory */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1">Category</label>
              <select
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setSubcategoryId('');
                }}
                className="flex h-11 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="">Select Category</option>
                {filteredCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1">Subcategory</label>
              <select
                value={subcategoryId}
                onChange={(e) => setSubcategoryId(e.target.value)}
                disabled={!categoryId || availableSubcategories.length === 0}
                className="flex h-11 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:opacity-40"
              >
                <option value="">None / Main Category</option>
                {availableSubcategories.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Description & Merchant */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1">Description</label>
              <Input
                type="text"
                placeholder="e.g. Breakfast, Chai, Grocery"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1">Merchant / Store</label>
              <Input
                type="text"
                placeholder="e.g. Swiggy, DMart, Uber"
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
              />
            </div>
          </div>

          {/* Payment Method */}
          <div>
            <label className="text-xs font-medium text-slate-300 block mb-1">Payment Method</label>
            <div className="grid grid-cols-4 gap-2">
              {[
                { id: 'upi', label: 'UPI / GPay' },
                { id: 'cash', label: 'Cash' },
                { id: 'card', label: 'Card' },
                { id: 'other', label: 'Other' },
              ].map((pm) => (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => setPaymentMethod(pm.id)}
                  className={`py-2 px-2 text-xs font-semibold rounded-xl border transition-all text-center ${
                    paymentMethod === pm.id
                      ? 'border-brand-500 bg-brand-500/10 text-brand-400'
                      : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  {pm.label}
                </button>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
            <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" /> Saving...
                </span>
              ) : (
                'Save Expense'
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
