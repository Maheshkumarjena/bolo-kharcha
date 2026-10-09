'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { LayoutDashboard, Plus, Trash2, Tag, Loader2, X, ChevronDown, ChevronUp } from 'lucide-react';

const PRESET_COLORS = [
  '#22c55e', '#3b82f6', '#f97316', '#ec4899', '#8b5cf6',
  '#eab308', '#06b6d4', '#f43f5e', '#10b981', '#64748b'
];

export default function CategoriesPage() {
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Add / Edit Dialog state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'expense' | 'income'>('expense');
  const [parentId, setParentId] = useState<string>('');
  const [keywords, setKeywords] = useState('');
  const [color, setColor] = useState('#22c55e');
  const [saving, setSaving] = useState(false);

  // Edit Keywords Modal state
  const [editingCategory, setEditingCategory] = useState<any | null>(null);
  const [editKeywordInput, setEditKeywordInput] = useState('');

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/categories');
      const json = await res.json();
      if (json.data) {
        setCategories(json.data);
      }
    } catch (err) {
      console.error('Failed to load categories', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setSaving(true);
    try {
      const kwArray = keywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean);

      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          kind,
          parent_id: parentId || undefined,
          keywords: kwArray,
          color,
        }),
      });

      if (res.ok) {
        setIsAddOpen(false);
        setName('');
        setKeywords('');
        setParentId('');
        fetchCategories();
      }
    } catch (err) {
      console.error('Failed to create category', err);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateKeywords = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory) return;

    setSaving(true);
    try {
      const kwArray = editKeywordInput
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean);

      const res = await fetch(`/api/categories/${editingCategory.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          keywords: kwArray,
        }),
      });

      if (res.ok) {
        setEditingCategory(null);
        fetchCategories();
      }
    } catch (err) {
      console.error('Failed to update keywords', err);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (!confirm('Are you sure you want to delete this category?')) return;
    try {
      const res = await fetch(`/api/categories/${id}`, { method: 'DELETE' });
      if (res.ok) fetchCategories();
    } catch (err) {
      console.error('Failed to delete category', err);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white flex items-center gap-2">
            <LayoutDashboard className="h-6 w-6 text-brand-400" /> Category Manager
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            View seeded categories & customize Hinglish speech recognition keywords
          </p>
        </div>

        <Button
          onClick={() => setIsAddOpen(true)}
          className="flex items-center gap-2 bg-gradient-to-r from-brand-500 to-emerald-400 text-slate-950 font-black shadow-lg shadow-emerald-500/20"
        >
          <Plus className="h-4 w-4" /> Add Category
        </Button>
      </div>

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3 text-slate-500">
          <Loader2 className="h-8 w-8 animate-spin text-brand-500" />
          <span className="text-sm font-medium">Loading category tree...</span>
        </div>
      ) : (
        <div className="space-y-4">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="p-4 sm:p-5 rounded-2xl border border-slate-800/90 bg-slate-950/70 backdrop-blur-md space-y-3 shadow-lg"
            >
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-3">
                  <div
                    className="h-4 w-4 rounded-full shrink-0 shadow-sm"
                    style={{ backgroundColor: cat.color || '#22c55e' }}
                  />
                  <span className="font-extrabold text-base text-white">{cat.name}</span>
                  <span
                    className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${
                      cat.kind === 'income'
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        : 'bg-slate-900 text-slate-400 border border-slate-800'
                    }`}
                  >
                    {cat.kind}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setEditingCategory(cat);
                      setEditKeywordInput((cat.keywords || []).join(', '));
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white text-xs font-bold transition-all active:scale-95"
                  >
                    <Tag className="h-3.5 w-3.5 text-brand-400" /> Edit Keywords
                  </button>
                  {!cat.is_default && (
                    <button
                      onClick={() => handleDeleteCategory(cat.id)}
                      className="p-2 rounded-xl text-slate-400 hover:text-red-400 hover:bg-red-500/10 active:scale-95 transition-all"
                      title="Delete category"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Keywords Tag List */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">Speech Keywords:</span>
                {(cat.keywords || []).length === 0 ? (
                  <span className="text-xs text-slate-600 italic">No custom keywords added</span>
                ) : (
                  (cat.keywords || []).map((kw: string, i: number) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 text-xs font-medium"
                    >
                      {kw}
                    </span>
                  ))
                )}
              </div>

              {/* Subcategories */}
              {cat.subcategories && cat.subcategories.length > 0 && (
                <div className="pt-3 border-t border-slate-800/80 space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Subcategories ({cat.subcategories.length})
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {cat.subcategories.map((sub: any) => (
                      <div
                        key={sub.id}
                        className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800/80 flex items-center justify-between text-xs"
                      >
                        <span className="font-bold text-slate-200 truncate">{sub.name}</span>
                        <button
                          onClick={() => {
                            setEditingCategory(sub);
                            setEditKeywordInput((sub.keywords || []).join(', '));
                          }}
                          className="text-slate-400 hover:text-brand-300 p-1"
                          title="Edit keywords"
                        >
                          <Tag className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add Custom Category Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl relative">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Add Custom Category</h3>
              <button onClick={() => setIsAddOpen(false)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCategory} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">Category Name</label>
                <Input
                  type="text"
                  placeholder="e.g. Subscriptions, Pet Care"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="bg-slate-950 border-slate-800 text-sm rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-400 block mb-1">Type</label>
                  <select
                    value={kind}
                    onChange={(e: any) => setKind(e.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs sm:text-sm text-slate-100 focus:outline-none"
                  >
                    <option value="expense">Expense (-)</option>
                    <option value="income">Income (+)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-400 block mb-1">Parent Category</label>
                  <select
                    value={parentId}
                    onChange={(e) => setParentId(e.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs sm:text-sm text-slate-100 focus:outline-none"
                  >
                    <option value="">None (Top Level)</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1.5">Color Tag</label>
                <div className="flex flex-wrap gap-2">
                  {PRESET_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      className={`h-7 w-7 rounded-full transition-transform ${
                        color === c ? 'ring-2 ring-white scale-110' : 'opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">
                  Hinglish Speech Keywords (Comma-separated)
                </label>
                <Input
                  type="text"
                  placeholder="e.g. dog food, vet, puppy, cat"
                  value={keywords}
                  onChange={(e) => setKeywords(e.target.value)}
                  className="bg-slate-950 border-slate-800 text-sm rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" onClick={() => setIsAddOpen(false)} className="rounded-xl">
                  Cancel
                </Button>
                <Button type="submit" disabled={saving} className="bg-brand-500 text-slate-950 font-black rounded-xl px-5">
                  {saving ? 'Creating...' : 'Create Category'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Keywords Modal */}
      {editingCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl relative">
            <button
              onClick={() => setEditingCategory(null)}
              className="absolute top-4 right-4 p-1 rounded-lg text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="space-y-1">
              <h3 className="text-lg font-bold text-white">
                Speech Keywords: {editingCategory.name}
              </h3>
              <p className="text-xs text-slate-400">
                Add words or Hinglish spellings that the AI should recognize for this category.
              </p>
            </div>

            <form onSubmit={handleUpdateKeywords} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">
                  Keywords (Comma-separated)
                </label>
                <Input
                  type="text"
                  placeholder="chai, chaay, tea, coffee, kaapi"
                  value={editKeywordInput}
                  onChange={(e) => setEditKeywordInput(e.target.value)}
                  className="bg-slate-950 border-slate-800 text-sm rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" onClick={() => setEditingCategory(null)} className="rounded-xl">
                  Cancel
                </Button>
                <Button type="submit" disabled={saving} className="bg-brand-500 text-slate-950 font-black rounded-xl px-5">
                  {saving ? 'Saving...' : 'Save Keywords'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

