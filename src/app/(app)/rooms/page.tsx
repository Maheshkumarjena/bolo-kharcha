'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Users, Plus, KeyRound, ArrowRight, Loader2, X, Sparkles, Wallet, Copy, Check } from 'lucide-react';
import { formatINR } from '@/lib/money';

export default function RoomsPage() {
  const [rooms, setRooms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Create Room Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);

  // Join Room Modal
  const [isJoinOpen, setIsJoinOpen] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Copied code feedback
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    fetchRooms();
  }, []);

  const fetchRooms = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/rooms');
      const json = await res.json();
      if (json.data) {
        setRooms(json.data);
      }
    } catch (err) {
      console.error('Failed to load rooms', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setCreating(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), description: description.trim() }),
      });

      const json = await res.json();
      if (res.ok && json.data) {
        setIsCreateOpen(false);
        setName('');
        setDescription('');
        fetchRooms();
      } else {
        setErrorMsg(json.error?.message || 'Failed to create room');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error creating room');
    } finally {
      setCreating(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;

    setJoining(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/rooms/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: joinCode.trim() }),
      });

      const json = await res.json();
      if (res.ok && json.data) {
        setIsJoinOpen(false);
        setJoinCode('');
        fetchRooms();
      } else {
        setErrorMsg(json.error?.message || 'Invalid room code');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error joining room');
    } finally {
      setJoining(false);
    }
  };

  const handleCopyCode = (code: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white flex items-center gap-2">
            <Users className="h-6 w-6 text-brand-400" /> Split Rooms & Groups
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Create or join a shared room to log, split & settle group expenses automatically
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Button
            onClick={() => {
              setErrorMsg(null);
              setIsJoinOpen(true);
            }}
            variant="outline"
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 border-slate-800 bg-slate-900 text-xs font-bold rounded-xl"
          >
            <KeyRound className="h-4 w-4 text-brand-400" /> Join Room
          </Button>

          <Button
            onClick={() => {
              setErrorMsg(null);
              setIsCreateOpen(true);
            }}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 bg-gradient-to-r from-brand-500 to-emerald-400 text-slate-950 font-black text-xs sm:text-sm rounded-xl shadow-lg shadow-emerald-500/20"
          >
            <Plus className="h-4 w-4" /> Create Room
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3 text-slate-500">
          <Loader2 className="h-8 w-8 animate-spin text-brand-500" />
          <span className="text-sm font-medium">Loading your split rooms...</span>
        </div>
      ) : rooms.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-slate-800 rounded-3xl bg-slate-950/40 space-y-4 max-w-md mx-auto p-6">
          <div className="h-14 w-14 rounded-2xl bg-brand-500/10 border border-brand-500/20 text-brand-400 flex items-center justify-center mx-auto">
            <Users className="h-7 w-7" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-lg font-bold text-white">No Split Rooms Yet</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Create a room for a trip, flat rent, or party, or enter a join code from a friend to start splitting expenses.
            </p>
          </div>
          <div className="flex justify-center gap-2 pt-2">
            <Button
              onClick={() => setIsJoinOpen(true)}
              variant="outline"
              size="sm"
              className="border-slate-800 text-slate-300 rounded-xl"
            >
              <KeyRound className="h-3.5 w-3.5 mr-1 text-brand-400" /> Join Code
            </Button>
            <Button
              onClick={() => setIsCreateOpen(true)}
              size="sm"
              className="bg-brand-500 text-slate-950 font-black rounded-xl"
            >
              <Plus className="h-3.5 w-3.5 mr-1" /> Create Room
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {rooms.map((room) => (
            <Link
              key={room.id}
              href={`/rooms/${room.id}`}
              className="group p-5 rounded-2xl border border-slate-800/90 bg-slate-950/70 hover:border-brand-500/40 hover:bg-slate-900/80 transition-all shadow-xl backdrop-blur-md space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-extrabold text-white group-hover:text-brand-300 transition-colors">
                      {room.name}
                    </h3>
                    {room.description && (
                      <p className="text-xs text-slate-400 line-clamp-1 mt-0.5">{room.description}</p>
                    )}
                  </div>

                  <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-900 text-brand-300 border border-slate-800">
                    {room.my_role}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 font-mono text-xs">
                    <span>Code: {room.code}</span>
                    <button
                      type="button"
                      onClick={(e) => handleCopyCode(room.code, e)}
                      className="text-slate-400 hover:text-brand-300"
                      title="Copy code"
                    >
                      {copiedCode === room.code ? (
                        <Check className="h-3 w-3 text-emerald-400" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs font-semibold">
                <div className="flex items-center gap-3 text-slate-400">
                  <span className="flex items-center gap-1">
                    <Users className="h-3.5 w-3.5 text-brand-400" /> {room.member_count} {room.member_count === 1 ? 'member' : 'members'}
                  </span>
                  <span>•</span>
                  <span>Total: <strong className="text-white font-black">{formatINR(room.total_spend || 0)}</strong></span>
                </div>

                <span className="text-brand-400 flex items-center gap-0.5 group-hover:translate-x-1 transition-transform font-bold">
                  View <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Create Room Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl relative">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Users className="h-5 w-5 text-brand-400" /> Create Split Room
              </h3>
              <button onClick={() => setIsCreateOpen(false)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Set up a group room for your trip, apartment, or outing. You'll get a shareable 6-digit code.
            </p>

            <form onSubmit={handleCreateRoom} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">Room Name</label>
                <Input
                  type="text"
                  placeholder="e.g. Goa Trip 2026, Flat 302 Rent"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="bg-slate-950 border-slate-800 text-sm rounded-xl"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">Description (Optional)</label>
                <Input
                  type="text"
                  placeholder="e.g. Weekend vacation & hotel expenses"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="bg-slate-950 border-slate-800 text-sm rounded-xl"
                />
              </div>

              {errorMsg && <p className="text-xs text-red-400">{errorMsg}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" onClick={() => setIsCreateOpen(false)} className="rounded-xl text-slate-400">
                  Cancel
                </Button>
                <Button type="submit" disabled={creating} className="bg-gradient-to-r from-brand-500 to-emerald-400 text-slate-950 font-black rounded-xl px-5">
                  {creating ? 'Creating...' : 'Create Room'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Join Room Modal */}
      {isJoinOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl relative">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-brand-400" /> Join Existing Room
              </h3>
              <button onClick={() => setIsJoinOpen(false)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Enter the 6-character room code shared by your friend (e.g. <strong className="text-brand-300">GOA892</strong>).
            </p>

            <form onSubmit={handleJoinRoom} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">6-Character Room Code</label>
                <Input
                  type="text"
                  placeholder="GOA892"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  required
                  maxLength={6}
                  className="bg-slate-950 border-slate-800 text-center uppercase tracking-widest text-lg font-black text-brand-400 rounded-xl h-12"
                />
              </div>

              {errorMsg && <p className="text-xs text-red-400 text-center">{errorMsg}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" onClick={() => setIsJoinOpen(false)} className="rounded-xl text-slate-400">
                  Cancel
                </Button>
                <Button type="submit" disabled={joining} className="bg-brand-500 text-slate-950 font-black rounded-xl px-5">
                  {joining ? 'Joining...' : 'Join Room'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
