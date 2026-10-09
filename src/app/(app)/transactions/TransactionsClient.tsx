'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import dynamic from 'next/dynamic';
import { Button } from '@/components/ui/button';
import { TransactionItem } from '@/components/transactions/TransactionItem';
import { TransactionFilterBar } from '@/components/transactions/TransactionFilterBar';
import { Toast } from '@/components/ui/toast';
import { Plus, ReceiptText, ChevronLeft, ChevronRight, Loader2, ArrowUpRight, ArrowDownLeft } from 'lucide-react';
import { formatINR } from '@/lib/money';

const TransactionDialog = dynamic(
  () => import('@/components/transactions/TransactionDialog').then((mod) => mod.TransactionDialog),
  { ssr: false },
);

const ConfirmDeleteModal = dynamic(
  () => import('@/components/transactions/ConfirmDeleteModal').then((mod) => mod.ConfirmDeleteModal),
  { ssr: false },
);

interface TransactionsClientProps {
  initialTransactions: any[];
  initialCategories: any[];
  initialRawCategories: any[];
  initialPagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export function TransactionsClient({
  initialTransactions,
  initialCategories,
  initialRawCategories,
  initialPagination,
}: TransactionsClientProps) {
  const [transactions, setTransactions] = useState<any[]>(initialTransactions);
  const [categories, setCategories] = useState<any[]>(initialCategories);
  const [rawCategories, setRawCategories] = useState<any[]>(initialRawCategories);
  const [loading, setLoading] = useState(false);

  // Filter state
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [type, setType] = useState('');
  const [payment, setPayment] = useState('');
  const [category, setCategory] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState(initialPagination);

  // Dialog & Toast state
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<any | null>(null);
  const [deletingTransaction, setDeletingTransaction] = useState<any | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [toast, setToast] = useState<{ message: string; lastDeletedId?: string } | null>(null);
  const didHydrateRef = useRef(false);

  // Fetch Categories
  useEffect(() => {
    async function fetchCategories() {
      if (rawCategories.length > 0) return;
      try {
        const res = await fetch('/api/categories');
        const data = await res.json();
        if (data.data) {
          setCategories(data.data);
          setRawCategories(data.raw || []);
        }
      } catch (err) {
        console.error('Failed to load categories', err);
      }
    }
    fetchCategories();
  }, [rawCategories.length]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);

    return () => window.clearTimeout(timer);
  }, [search]);

  // Fetch Transactions
  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('q', debouncedSearch);
      if (type) params.set('type', type);
      if (payment) params.set('payment', payment);
      if (category) params.set('category', category);
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
      params.set('page', String(page));
      params.set('limit', '20');

      const res = await fetch(`/api/transactions?${params.toString()}`);
      const json = await res.json();
      if (json.data) {
        setTransactions(json.data);
        if (json.pagination) {
          setPagination(json.pagination);
        }
      }
    } catch (err) {
      console.error('Failed to load transactions', err);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, type, payment, category, fromDate, toDate, page]);

  useEffect(() => {
    if (!didHydrateRef.current) {
      didHydrateRef.current = true;
      return;
    }
    fetchTransactions();
  }, [fetchTransactions]);

  const handleResetFilters = () => {
    setSearch('');
    setType('');
    setPayment('');
    setCategory('');
    setFromDate('');
    setToDate('');
    setPage(1);
  };

  const parentCategories = useMemo(() => rawCategories.filter((c) => !c.parent_id), [rawCategories]);

  const handleSaveTransaction = useCallback(async (data: any) => {
    if (editingTransaction) {
      const res = await fetch(`/api/transactions/${editingTransaction.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('Failed to update transaction');
    } else {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('Failed to create transaction');
    }
    fetchTransactions();
  }, [editingTransaction, fetchTransactions]);

  const handleConfirmDelete = useCallback(async () => {
    if (!deletingTransaction) return;
    setDeleteLoading(true);
    try {
      const id = deletingTransaction.id;
      const res = await fetch(`/api/transactions/${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setToast({
          message: 'Transaction deleted',
          lastDeletedId: id,
        });
        setDeletingTransaction(null);
        fetchTransactions();
      }
    } catch (err) {
      console.error('Failed to delete transaction', err);
    } finally {
      setDeleteLoading(false);
    }
  }, [deletingTransaction, fetchTransactions]);

  const handleRestoreTransaction = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/transactions/${id}/restore`, {
        method: 'POST',
      });
      if (res.ok) {
        setToast({ message: 'Transaction restored' });
        fetchTransactions();
      }
    } catch (err) {
      console.error('Failed to restore transaction', err);
    }
  }, [fetchTransactions]);

  // Calculate quick totals for current list view
  const { totalExpense, totalIncome } = useMemo(() => {
    return transactions.reduce(
      (totals, t) => {
        if (t.type === 'expense') {
          totals.totalExpense += Number(t.amount);
        } else if (t.type === 'income') {
          totals.totalIncome += Number(t.amount);
        }
        return totals;
      },
      { totalExpense: 0, totalIncome: 0 },
    );
  }, [transactions]);

  return (
    <div className="space-y-6">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center gap-2">
            <ReceiptText className="h-5 w-5 sm:h-6 sm:w-6 text-brand-400" /> Expense History
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            View, search, and manage all your voice and manual entries
          </p>
        </div>

        <Button
          onClick={() => {
            setEditingTransaction(null);
            setIsDialogOpen(true);
          }}
          className="flex items-center gap-2 bg-gradient-to-r from-brand-500 to-emerald-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg shadow-emerald-500/20"
        >
          <Plus className="h-4 w-4" /> Add Expense
        </Button>
      </div>


      {/* Filter Bar */}
      <TransactionFilterBar
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        type={type}
        onTypeChange={(val) => {
          setType(val);
          setPage(1);
        }}
        payment={payment}
        onPaymentChange={(val) => {
          setPayment(val);
          setPage(1);
        }}
        category={category}
        onCategoryChange={(val) => {
          setCategory(val);
          setPage(1);
        }}
        categories={parentCategories}
        fromDate={fromDate}
        onFromDateChange={(val) => {
          setFromDate(val);
          setPage(1);
        }}
        toDate={toDate}
        onToDateChange={(val) => {
          setToDate(val);
          setPage(1);
        }}
        onReset={handleResetFilters}
      />

      {/* Page Total Summary Bar */}
      <div className="grid grid-cols-2 gap-4">
        <div className="p-3.5 rounded-xl border border-red-500/20 bg-red-500/5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ArrowUpRight className="h-4 w-4 text-red-400" />
            <span className="text-xs font-semibold text-red-300">Page Expense Total</span>
          </div>
          <span className="font-extrabold text-sm text-red-400">-{formatINR(totalExpense)}</span>
        </div>

        <div className="p-3.5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ArrowDownLeft className="h-4 w-4 text-emerald-400" />
            <span className="text-xs font-semibold text-emerald-300">Page Income Total</span>
          </div>
          <span className="font-extrabold text-sm text-emerald-400">+{formatINR(totalIncome)}</span>
        </div>
      </div>

      {/* Transactions List */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3 text-slate-500">
          <Loader2 className="h-8 w-8 animate-spin text-brand-500" />
          <span className="text-sm font-medium">Loading transactions...</span>
        </div>
      ) : transactions.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-slate-800 rounded-2xl bg-slate-900/30 space-y-3">
          <ReceiptText className="h-10 w-10 text-slate-600 mx-auto" />
          <div className="space-y-1">
            <p className="text-base font-bold text-slate-300">No transactions found</p>
            <p className="text-xs text-slate-500">
              Try adjusting your filters or record an expense using the Voice Mic on Home.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setEditingTransaction(null);
              setIsDialogOpen(true);
            }}
          >
            Add Manual Expense
          </Button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {transactions.map((tx) => (
            <TransactionItem
              key={tx.id}
              transaction={tx}
              onEdit={(t) => {
                setEditingTransaction(t);
                setIsDialogOpen(true);
              }}
              onDelete={(_, fullTx) => setDeletingTransaction(fullTx || tx)}
            />
          ))}
        </div>
      )}

      {/* Pagination Controls */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between pt-4 border-t border-slate-800 text-xs text-slate-400">
          <span>
            Showing page {pagination.page} of {pagination.totalPages} ({pagination.total} entries)
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              <ChevronLeft className="h-4 w-4 mr-1" /> Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>
      )}

      {/* Add / Edit Transaction Dialog */}
      <TransactionDialog
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        onSave={handleSaveTransaction}
        categories={categories}
        initialData={editingTransaction}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={!!deletingTransaction}
        onClose={() => setDeletingTransaction(null)}
        onConfirm={handleConfirmDelete}
        transaction={deletingTransaction}
        loading={deleteLoading}
      />

      {/* Undo Toast */}
      {toast && (
        <Toast
          message={toast.message}
          onUndo={
            toast.lastDeletedId
              ? () => {
                  handleRestoreTransaction(toast.lastDeletedId!);
                  setToast(null);
                }
              : undefined
          }
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
}
