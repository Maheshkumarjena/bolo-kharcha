'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Users,
  Plus,
  Copy,
  Check,
  ArrowLeft,
  Loader2,
  Trash2,
  ArrowUpRight,
  ArrowDownLeft,
  Sparkles,
  ReceiptText,
  X,
  Mic,
  Share2,
  Camera,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { formatINR } from '@/lib/money';
import { formatFriendlyDate } from '@/lib/dates';
import { MicRecorder } from '@/components/voice/MicRecorder';

const ReceiptScannerModal = dynamic(
  () => import('@/components/receipt/ReceiptScannerModal').then((mod) => mod.ReceiptScannerModal),
  { ssr: false },
);

interface RoomDetailProps {
  params: { id: string };
}

export default function RoomDetailPage({ params }: RoomDetailProps) {
  const roomId = params.id;
  const router = useRouter();

  const [roomData, setRoomData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  // Add Expense Modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState('');
  const [splitType, setSplitType] = useState<'equal' | 'custom'>('equal');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchRoomData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/rooms/${roomId}`);
      const json = await res.json();
      if (json.data) {
        setRoomData(json.data);
      } else if (res.status === 403 || res.status === 404) {
        router.push('/rooms');
      }
    } catch (err) {
      console.error('Failed to load room details', err);
    } finally {
      setLoading(false);
    }
  }, [roomId, router]);

  useEffect(() => {
    fetchRoomData();
  }, [fetchRoomData]);

  const handleCopyCode = () => {
    if (!roomData?.room?.code) return;
    navigator.clipboard.writeText(roomData.room.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !amount || Number(amount) <= 0) return;

    setSaving(true);
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/rooms/${roomId}/expenses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          amount: Number(amount),
          paid_by: paidBy || undefined,
          split_type: splitType,
        }),
      });

      if (res.ok) {
        setIsAddOpen(false);
        setTitle('');
        setAmount('');
        fetchRoomData();
      } else {
        const json = await res.json();
        setErrorMsg(json.error?.message || 'Failed to add expense');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to add expense');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteExpense = async (expenseId: string) => {
    if (!confirm('Are you sure you want to delete this expense?')) return;
    try {
      const res = await fetch(`/api/rooms/${roomId}/expenses?expenseId=${expenseId}`, {
        method: 'DELETE',
      });
      if (res.ok) fetchRoomData();
    } catch (err) {
      console.error('Failed to delete expense', err);
    }
  };

  const handleLeaveOrDeleteRoom = async () => {
    const isOwner = roomData?.my_role === 'owner';
    const msg = isOwner
      ? 'Delete this room permanently for all members?'
      : 'Leave this split room?';
    if (!confirm(msg)) return;

    try {
      const res = await fetch(`/api/rooms/${roomId}`, { method: 'DELETE' });
      if (res.ok) router.push('/rooms');
    } catch (err) {
      console.error('Failed to leave room', err);
    }
  };

  const handleVoiceTranscript = async (transcript: string) => {
    // Parse voice transcript into title and amount
    const numbers = transcript.match(/\d+/g);
    let parsedAmt = numbers ? numbers[0] : '';
    let parsedTitle = transcript.replace(/\d+/g, '').replace(/ka|ko|par|in|for/gi, '').trim();

    if (parsedAmt) setAmount(parsedAmt);
    if (parsedTitle) setTitle(parsedTitle);
    setIsAddOpen(true);
  };

  const handleReceiptScanned = (result: { receipt: any; items: any[]; summary: string }) => {
    const merchantName = result.receipt?.merchant ? `${result.receipt.merchant} Bill` : 'Receipt Bill';
    setTitle(merchantName);
    if (result.receipt?.total_amount) {
      setAmount(String(result.receipt.total_amount));
    }
    setErrorMsg(null);
    setIsAddOpen(true);
  };

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center space-y-3 text-slate-500">
        <Loader2 className="h-8 w-8 animate-spin text-brand-500" />
        <span className="text-sm font-medium">Loading room details & settlements...</span>
      </div>
    );
  }

  if (!roomData) return null;

  const { room, members, expenses, balances, settlements, totalGroupSpend, my_role } = roomData;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/rooms"
            className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white active:scale-95 transition-all"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-black tracking-tight text-white">{room.name}</h1>
              <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-brand-500/15 text-brand-300 border border-brand-500/30">
                {my_role}
              </span>
            </div>
            {room.description && <p className="text-xs text-slate-400">{room.description}</p>}
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
          {/* Share Code Button */}
          <button
            onClick={handleCopyCode}
            className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 hover:text-white text-xs font-mono font-bold flex items-center gap-1.5 active:scale-95 transition-all"
          >
            <Share2 className="h-3.5 w-3.5 text-brand-400" />
            <span>Code: {room.code}</span>
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5 text-slate-400" />}
          </button>

          {/* Scan Bill Button */}
          <button
            type="button"
            onClick={() => setIsReceiptModalOpen(true)}
            className="px-3 py-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 text-xs font-bold flex items-center gap-1.5 active:scale-95 transition-all shadow-md"
          >
            <Camera className="h-3.5 w-3.5 stroke-[2.5]" />
            <span className="hidden sm:inline">Scan Bill</span>
            <span className="sm:hidden">Bill</span>
          </button>

          <Button
            onClick={() => {
              setErrorMsg(null);
              setIsAddOpen(true);
            }}
            className="bg-gradient-to-r from-brand-500 to-emerald-400 text-slate-950 font-black text-xs sm:text-sm rounded-xl shadow-lg shadow-emerald-500/20"
          >
            <Plus className="h-4 w-4 mr-1" /> Add Expense
          </Button>
        </div>
      </div>

      {/* Voice & Vision Quick Capture Chip inside Room */}
      <div className="p-4 rounded-2xl border border-brand-500/25 bg-slate-950/70 backdrop-blur-md space-y-3 shadow-xl">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-brand-300 flex items-center gap-1.5 uppercase tracking-wider">
            <Sparkles className="h-3.5 w-3.5" /> Log in {room.name} with Voice or Bill
          </span>
          <button
            type="button"
            onClick={() => setIsReceiptModalOpen(true)}
            className="inline-flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300 font-bold active:scale-95 transition-all"
          >
            <Camera className="h-3.5 w-3.5" /> Snap Bill
          </button>
        </div>
        <MicRecorder onTranscript={handleVoiceTranscript} />
      </div>

      {/* Group Balances & Settlement Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Member Balances */}
        <div className="p-4 sm:p-5 rounded-2xl border border-slate-800/90 bg-slate-950/70 backdrop-blur-md space-y-3 shadow-xl">
          <div className="flex items-center justify-between">
            <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
              <Users className="h-4 w-4 text-brand-400" /> Member Balances
            </h3>
            <span className="text-xs text-slate-400">Total Group Spend: <strong className="text-white font-black">{formatINR(totalGroupSpend)}</strong></span>
          </div>

          <div className="space-y-2">
            {balances.map((b: any) => (
              <div
                key={b.user_id}
                className="p-3 rounded-xl bg-slate-900/80 border border-slate-800/80 flex items-center justify-between text-xs"
              >
                <div className="space-y-0.5">
                  <span className="font-bold text-white text-sm block">{b.display_name}</span>
                  <span className="text-[11px] text-slate-400">
                    Paid {formatINR(b.totalPaid)} • Share {formatINR(b.totalShare)}
                  </span>
                </div>

                <div className="text-right">
                  {b.netBalance > 0.01 ? (
                    <span className="font-black text-emerald-400 text-sm block">
                      gets +{formatINR(b.netBalance)}
                    </span>
                  ) : b.netBalance < -0.01 ? (
                    <span className="font-black text-red-400 text-sm block">
                      owes -{formatINR(Math.abs(b.netBalance))}
                    </span>
                  ) : (
                    <span className="font-bold text-slate-400 text-xs block">Settled</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Simplified Settlements */}
        <div className="p-4 sm:p-5 rounded-2xl border border-slate-800/90 bg-slate-950/70 backdrop-blur-md space-y-3 shadow-xl flex flex-col justify-between">
          <div className="space-y-3">
            <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
              <ReceiptText className="h-4 w-4 text-emerald-400" /> Simplified Settlements
            </h3>

            {settlements.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-slate-800 text-center text-xs text-slate-400">
                Everyone is fully settled up! No payments pending.
              </div>
            ) : (
              <div className="space-y-2">
                {settlements.map((s: any, idx: number) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-500/25 flex items-center justify-between text-xs font-bold"
                  >
                    <div className="flex items-center gap-2 text-slate-200">
                      <span className="text-red-400">{s.from_name}</span>
                      <ArrowUpRight className="h-4 w-4 text-slate-500" />
                      <span className="text-emerald-400">{s.to_name}</span>
                    </div>
                    <span className="text-sm font-black text-white">{formatINR(s.amount)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-800/80 flex justify-end">
            <button
              onClick={handleLeaveOrDeleteRoom}
              className="text-xs font-bold text-red-400 hover:text-red-300 transition-colors"
            >
              {my_role === 'owner' ? 'Delete Room' : 'Leave Room'}
            </button>
          </div>
        </div>
      </div>

      {/* Expenses History List */}
      <div className="space-y-3 pt-2">
        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
          <ReceiptText className="h-4 w-4 text-brand-400" /> Group Expenses ({expenses.length})
        </h3>

        {expenses.length === 0 ? (
          <div className="p-8 text-center border border-dashed border-slate-800 rounded-2xl bg-slate-950/40 text-xs text-slate-400">
            No expenses logged in this room yet. Add one above or speak into the mic!
          </div>
        ) : (
          <div className="space-y-2.5">
            {expenses.map((exp: any) => (
              <div
                key={exp.id}
                className="p-3.5 rounded-2xl border border-slate-800/80 bg-slate-950/50 flex items-center justify-between gap-3 shadow-sm hover:border-slate-700 transition-all"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white text-sm truncate">{exp.title}</span>
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-slate-400">
                      Paid by {exp.paid_by_name}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    <span>{formatFriendlyDate(exp.occurred_on)}</span> • <span className="capitalize">{exp.split_type} split</span>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-base font-black text-white">{formatINR(exp.amount)}</span>
                  <button
                    onClick={() => handleDeleteExpense(exp.id)}
                    className="p-2 rounded-xl text-slate-400 hover:text-red-400 hover:bg-red-500/15 transition-all"
                    title="Delete expense"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Expense Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl relative">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Add Expense to {room.name}</h3>
              <button onClick={() => setIsAddOpen(false)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddExpense} className="space-y-4">
              {/* Quick Scan Bill Shortcut */}
              <button
                type="button"
                onClick={() => setIsReceiptModalOpen(true)}
                className="w-full py-2.5 px-3 rounded-xl border border-dashed border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/15 text-emerald-300 text-xs font-bold flex items-center justify-center gap-2 transition-all active:scale-98"
              >
                <Camera className="h-4 w-4" />
                <span>Snap Bill Photo to Auto-Fill</span>
              </button>

              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">Expense Title / Item</label>
                <Input
                  type="text"
                  placeholder="e.g. Thalassa Dinner, Fuel refill"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  className="bg-slate-950 border-slate-800 text-sm rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">Amount (₹)</label>
                  <Input
                    type="number"
                    step="0.01"
                    placeholder="1200"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                    className="bg-slate-950 border-slate-800 text-lg font-black text-brand-400 rounded-xl"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">Paid By</label>
                  <select
                    value={paidBy}
                    onChange={(e) => setPaidBy(e.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs sm:text-sm text-slate-100 focus:outline-none"
                  >
                    {members.map((m: any) => (
                      <option key={m.user_id} value={m.user_id}>
                        {m.display_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">Split Type</label>
                <div className="flex items-center p-1 rounded-xl bg-slate-950 border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setSplitType('equal')}
                    className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${
                      splitType === 'equal' ? 'bg-brand-500/20 text-brand-300 border border-brand-500/30' : 'text-slate-400'
                    }`}
                  >
                    Equal Split ({members.length} members)
                  </button>
                </div>
              </div>

              {errorMsg && <p className="text-xs text-red-400">{errorMsg}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" onClick={() => setIsAddOpen(false)} className="rounded-xl text-slate-400">
                  Cancel
                </Button>
                <Button type="submit" disabled={saving} className="bg-gradient-to-r from-brand-500 to-emerald-400 text-slate-950 font-black rounded-xl px-5">
                  {saving ? 'Saving...' : 'Add Expense'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Receipt Scanner Modal */}
      <ReceiptScannerModal
        isOpen={isReceiptModalOpen}
        onClose={() => setIsReceiptModalOpen(false)}
        onReceiptScanned={handleReceiptScanned}
      />
    </div>
  );
}
