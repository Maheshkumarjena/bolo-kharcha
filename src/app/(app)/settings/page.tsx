'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Settings, Shield, Download, Trash2, CheckCircle2, AlertTriangle, Save, Loader2, Wand2, User, Globe, CreditCard } from 'lucide-react';

export default function SettingsPage() {
  const [profile, setProfile] = useState<any | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [autoSaveVoice, setAutoSaveVoice] = useState(false);
  const [preferredLanguage, setPreferredLanguage] = useState('hinglish');
  const [defaultPaymentMethod, setDefaultPaymentMethod] = useState('upi');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [backfilling, setBackfilling] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Delete modal state
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/profile');
      const json = await res.json();
      if (json.data) {
        setProfile(json.data);
        setDisplayName(json.data.display_name || '');
        setAutoSaveVoice(Boolean(json.data.auto_save_voice));
        setPreferredLanguage(json.data.preferred_language || 'hinglish');
        setDefaultPaymentMethod(json.data.default_payment_method || 'upi');
      }
    } catch (err) {
      console.error('Failed to load profile', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setToastMsg(null);

    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          display_name: displayName,
          auto_save_voice: autoSaveVoice,
          preferred_language: preferredLanguage,
          default_payment_method: defaultPaymentMethod,
        }),
      });

      if (res.ok) {
        setToastMsg('Settings saved successfully!');
        fetchProfile();
      }
    } catch (err) {
      console.error('Failed to update settings', err);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      const res = await fetch('/api/profile', { method: 'DELETE' });
      if (res.ok) {
        window.location.href = '/login';
      }
    } catch (err) {
      console.error('Failed to delete account', err);
    } finally {
      setDeleting(false);
    }
  };

  const handleBackfillCategories = async () => {
    setBackfilling(true);
    setToastMsg(null);

    try {
      const res = await fetch('/api/transactions/backfill-categories', { method: 'POST' });
      const json = await res.json();

      if (!res.ok) {
        setToastMsg(json.error?.message || 'Could not fix old categories right now.');
        return;
      }

      const updated = Number(json.data?.updated || 0);
      const scanned = Number(json.data?.scanned || 0);
      setToastMsg(
        updated > 0
          ? `Fixed ${updated} old uncategorized ${updated === 1 ? 'entry' : 'entries'}.`
          : scanned > 0
            ? 'Checked old entries. No confident category matches found.'
            : 'No uncategorized entries found.'
      );
    } catch (err) {
      console.error('Failed to backfill categories', err);
      setToastMsg('Could not fix old categories right now.');
    } finally {
      setBackfilling(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-black tracking-tight text-white flex items-center gap-2">
          <Settings className="h-6 w-6 text-brand-400" /> Account & Preferences
        </h1>
        <p className="text-xs sm:text-sm text-slate-400">
          Manage your profile, AI speech defaults, and privacy settings
        </p>
      </div>

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3 text-slate-500">
          <Loader2 className="h-8 w-8 animate-spin text-brand-500" />
          <span className="text-sm font-medium">Loading settings...</span>
        </div>
      ) : (
        <div className="space-y-5">
          {toastMsg && (
            <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2 shadow-sm">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>{toastMsg}</span>
            </div>
          )}

          {/* User Profile Info Badge */}
          <div className="p-4 sm:p-5 rounded-2xl border border-slate-800/90 bg-slate-950/70 backdrop-blur-md flex items-center gap-3.5 shadow-xl">
            <div className="h-12 w-12 rounded-2xl bg-gradient-to-tr from-brand-600 to-emerald-400 text-slate-950 flex items-center justify-center font-black text-lg shadow-md shadow-emerald-500/20 shrink-0">
              {(displayName || profile?.email || 'U')[0].toUpperCase()}
            </div>
            <div className="min-w-0 space-y-0.5">
              <h2 className="font-extrabold text-white text-base truncate">
                {displayName || 'App User'}
              </h2>
              <p className="text-xs text-slate-400 truncate">{profile?.email || 'Authenticated User'}</p>
            </div>
          </div>

          {/* Preferences Form */}
          <form onSubmit={handleSaveSettings} className="p-4 sm:p-6 rounded-2xl border border-slate-800/90 bg-slate-950/70 backdrop-blur-md space-y-5 shadow-xl">
            <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
              <User className="h-4 w-4 text-brand-400" /> General Preferences
            </h3>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-300">Display Name</label>
              <Input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your name"
                className="bg-slate-900/90 border-slate-800 text-sm rounded-xl"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-300">Email Address</label>
              <Input type="email" value={profile?.email || ''} disabled className="opacity-50 bg-slate-900 border-slate-800 text-sm rounded-xl" />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5 text-brand-400" /> Preferred Voice Language
              </label>
              <select
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-800 bg-slate-900/90 px-3 text-xs sm:text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="hinglish">Hinglish (Roman Hindi + English mixed)</option>
                <option value="hindi">Hindi (Devanagari)</option>
                <option value="english">English</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <CreditCard className="h-3.5 w-3.5 text-brand-400" /> Default Payment Method
              </label>
              <select
                value={defaultPaymentMethod}
                onChange={(e) => setDefaultPaymentMethod(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-800 bg-slate-900/90 px-3 text-xs sm:text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="upi">UPI / GPay / Paytm (Default)</option>
                <option value="cash">Cash / Naqad</option>
                <option value="card">Credit / Debit Card</option>
                <option value="netbanking">Net Banking</option>
                <option value="other">Other</option>
              </select>
            </div>

            {/* Auto Save Toggle Switch */}
            <div className="flex items-center justify-between p-4 rounded-xl bg-slate-900/80 border border-slate-800/90 gap-3">
              <div className="space-y-0.5">
                <span className="text-xs sm:text-sm font-bold text-white block">Auto-Save High-Confidence Voice Entries</span>
                <span className="text-[11px] text-slate-400 block leading-normal">
                  Automatically save expenses when AI confidence score is ≥ 85% without showing confirmation step.
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={autoSaveVoice}
                onClick={() => setAutoSaveVoice(!autoSaveVoice)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  autoSaveVoice ? 'bg-brand-500' : 'bg-slate-800'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-slate-950 shadow-lg ring-0 transition duration-200 ease-in-out ${
                    autoSaveVoice ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={saving} className="bg-gradient-to-r from-brand-500 to-emerald-400 text-slate-950 font-black rounded-xl px-5 shadow-lg shadow-emerald-500/20">
                <Save className="h-4 w-4 mr-1.5" /> {saving ? 'Saving...' : 'Save Preferences'}
              </Button>
            </div>
          </form>

          {/* Fix Uncategorized Entries */}
          <div className="p-4 sm:p-5 rounded-2xl border border-slate-800/90 bg-slate-950/70 backdrop-blur-md space-y-3 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-slate-200 text-xs sm:text-sm font-bold">
                  <Wand2 className="h-4 w-4 text-brand-400" />
                  <span>Fix Uncategorized Entries</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Match older entries against your custom category speech keywords.
                </p>
              </div>
              <Button type="button" variant="outline" onClick={handleBackfillCategories} disabled={backfilling} className="rounded-xl text-xs font-bold border-slate-800">
                {backfilling ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Wand2 className="h-4 w-4 mr-2 text-brand-400" />}
                {backfilling ? 'Fixing...' : 'Run Fix'}
              </Button>
            </div>
          </div>

          {/* Data Privacy Notice */}
          <div className="p-4 sm:p-5 rounded-2xl border border-slate-800/90 bg-slate-950/70 backdrop-blur-md space-y-2 shadow-xl">
            <div className="flex items-center gap-2 text-slate-200 text-xs sm:text-sm font-bold">
              <Shield className="h-4 w-4 text-brand-400" />
              <span>Data Privacy & AI Guarantee</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Your voice audio clips are processed live via AI (Groq Whisper / OpenAI) to extract numbers and categories. Raw audio files are never saved on our servers.
            </p>
          </div>

          {/* Data Export & Account Deletion */}
          <div className="p-4 sm:p-5 rounded-2xl border border-red-500/30 bg-red-950/20 space-y-4 shadow-xl">
            <h3 className="text-sm sm:text-base font-bold text-red-400">Export & Data Management</h3>

            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                variant="outline"
                type="button"
                onClick={() => (window.location.href = '/api/export')}
                className="flex items-center justify-center gap-2 text-xs font-bold rounded-xl border-slate-800 bg-slate-900"
              >
                <Download className="h-4 w-4 text-emerald-400" /> Download All Expenses (CSV)
              </Button>

              <Button
                variant="destructive"
                type="button"
                onClick={() => setIsDeleteOpen(true)}
                className="flex items-center justify-center gap-2 text-xs font-bold rounded-xl"
              >
                <Trash2 className="h-4 w-4" /> Delete Account & Data
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {isDeleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-sm bg-slate-900 border border-red-500/40 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl relative">
            <div className="flex items-center gap-2 text-red-400 font-bold">
              <AlertTriangle className="h-5 w-5" />
              <span>Delete Account Permanently?</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              This action cannot be undone. All your expenses, budgets, custom categories, and history will be deleted permanently.
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setIsDeleteOpen(false)} disabled={deleting} className="rounded-xl text-slate-400">
                Cancel
              </Button>
              <Button variant="destructive" onClick={handleDeleteAccount} disabled={deleting} className="rounded-xl font-bold">
                {deleting ? 'Deleting...' : 'Yes, Delete Everything'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

