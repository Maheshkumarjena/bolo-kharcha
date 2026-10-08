'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Settings, Shield, Download, Trash2, CheckCircle2, AlertTriangle, Save, Loader2, Wand2 } from 'lucide-react';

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
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
          <Settings className="h-6 w-6 text-brand-400" /> Account & Voice Settings
        </h1>
        <p className="text-sm text-slate-400">
          Manage your profile preferences, AI voice behavior, and data privacy
        </p>
      </div>

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3 text-slate-500">
          <Loader2 className="h-8 w-8 animate-spin text-brand-500" />
          <span className="text-sm font-medium">Loading settings...</span>
        </div>
      ) : (
        <div className="space-y-6">
          {toastMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{toastMsg}</span>
            </div>
          )}

          {/* Preferences Form */}
          <form onSubmit={handleSaveSettings} className="p-6 rounded-2xl border border-slate-800 bg-slate-900/60 backdrop-blur-md space-y-5">
            <h3 className="text-base font-bold text-white">General Preferences</h3>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-300">Display Name</label>
              <Input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your name"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-300">Email Address</label>
              <Input type="email" value={profile?.email || ''} disabled className="opacity-50" />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-300">Preferred Voice Language</label>
              <select
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 text-sm text-slate-100"
              >
                <option value="hinglish">Hinglish (Roman Hindi + English mixed)</option>
                <option value="hindi">Hindi (Devanagari)</option>
                <option value="english">English</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-300">Default Mode of Payment</label>
              <select
                value={defaultPaymentMethod}
                onChange={(e) => setDefaultPaymentMethod(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 text-sm text-slate-100"
              >
                <option value="upi">UPI / GPay / Paytm (Default)</option>
                <option value="cash">Cash / Naqad</option>
                <option value="card">Credit / Debit Card</option>
                <option value="netbanking">Net Banking</option>
                <option value="other">Other</option>
              </select>
            </div>

            {/* Auto Save Toggle */}
            <div className="flex items-center justify-between p-4 rounded-xl bg-slate-950 border border-slate-800">
              <div className="space-y-0.5 pr-4">
                <span className="text-sm font-bold text-white block">Auto-Save High-Confidence Voice Entries</span>
                <span className="text-xs text-slate-400 block">
                  Automatically save expenses when AI confidence score is ≥ 85% without showing confirmation cards.
                </span>
              </div>
              <input
                type="checkbox"
                checked={autoSaveVoice}
                onChange={(e) => setAutoSaveVoice(e.target.checked)}
                className="h-5 w-5 rounded border-slate-800 bg-slate-900 text-brand-500 focus:ring-brand-500 cursor-pointer"
              />
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={saving}>
                <Save className="h-4 w-4 mr-2" /> {saving ? 'Saving...' : 'Save Settings'}
              </Button>
            </div>
          </form>

          {/* Privacy Disclosure Notice */}
          <div className="p-5 rounded-2xl border border-slate-800 bg-slate-900/60 backdrop-blur-md space-y-2">
            <div className="flex items-center gap-2 text-slate-200 text-sm font-bold">
              <Shield className="h-4 w-4 text-brand-400" />
              <span>Data Privacy & AI Processing</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Your voice audio clips are processed in real-time by third-party AI providers (Groq Whisper / OpenAI) to extract money amounts and categories. Audio files are never permanently stored on our servers. You can export or permanently delete your account data at any time below.
            </p>
          </div>

          <div className="p-5 rounded-2xl border border-slate-800 bg-slate-900/60 backdrop-blur-md space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-slate-200 text-sm font-bold">
                  <Wand2 className="h-4 w-4 text-brand-400" />
                  <span>Fix Old Categories</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Match older uncategorized entries against your category keywords and save real category IDs.
                </p>
              </div>
              <Button type="button" variant="outline" onClick={handleBackfillCategories} disabled={backfilling}>
                {backfilling ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Wand2 className="h-4 w-4 mr-2" />}
                {backfilling ? 'Fixing...' : 'Run Fix'}
              </Button>
            </div>
          </div>

          {/* Data Export & Account Deletion */}
          <div className="p-5 rounded-2xl border border-red-500/20 bg-red-500/5 space-y-4">
            <h3 className="text-base font-bold text-red-400">Danger Zone & Data Export</h3>

            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                variant="outline"
                onClick={() => (window.location.href = '/api/export')}
                className="flex items-center gap-2 text-xs"
              >
                <Download className="h-4 w-4" /> Download All Expense Data (CSV)
              </Button>

              <Button
                variant="destructive"
                onClick={() => setIsDeleteOpen(true)}
                className="flex items-center gap-2 text-xs"
              >
                <Trash2 className="h-4 w-4" /> Delete My Account & Data
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {isDeleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-slate-900 border border-red-500/40 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2 text-red-400 font-bold">
              <AlertTriangle className="h-5 w-5" />
              <span>Delete Account Permanently?</span>
            </div>
            <p className="text-xs text-slate-400">
              This action cannot be undone. All your expenses, budgets, categories, and voice history will be deleted permanently.
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setIsDeleteOpen(false)} disabled={deleting}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={handleDeleteAccount} disabled={deleting}>
                {deleting ? 'Deleting...' : 'Yes, Delete Everything'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
