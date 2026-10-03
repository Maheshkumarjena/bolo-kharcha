import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { Database } from '@/types/database';
import { Mic, LayoutDashboard, ReceiptText, PieChart, Wallet, Settings, LogOut, User } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // If Supabase URL is placeholder, mock a user for layout preview
  const isPlaceholder = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').includes('placeholder.supabase.co');
  
  if (!user && !isPlaceholder) {
    redirect('/login');
  }

  let profile: Database['public']['Tables']['profiles']['Row'] | null = null;
  if (user) {
    const { data } = await (supabase.from('profiles') as any)
      .select('*')
      .eq('id', user.id)
      .maybeSingle();
    profile = data as Database['public']['Tables']['profiles']['Row'] | null;
  }

  const displayName = profile?.display_name || user?.email?.split('@')[0] || 'User';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col pb-20 md:pb-0">
      {/* Top Header */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-brand-600 to-emerald-400 flex items-center justify-center shadow-lg shadow-brand-500/20 group-hover:scale-105 transition-transform">
              <Mic className="h-5 w-5 text-slate-950 stroke-[2.5]" />
            </div>
            <div>
              <span className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-white via-slate-100 to-slate-300 bg-clip-text text-transparent">
                Bolo-Kharcha
              </span>
              <span className="hidden sm:inline-block text-[10px] font-semibold text-brand-400 uppercase tracking-widest ml-2 px-1.5 py-0.5 rounded bg-brand-500/10 border border-brand-500/20">
                Voice AI
              </span>
            </div>
          </Link>

          {/* Desktop Nav Links */}
          <nav className="hidden md:flex items-center space-x-1 text-sm font-medium">
            <Link href="/" className="px-3.5 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-900 transition-colors flex items-center gap-2">
              <Mic className="h-4 w-4 text-brand-500" /> Log Voice
            </Link>
            <Link href="/transactions" className="px-3.5 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-900 transition-colors flex items-center gap-2">
              <ReceiptText className="h-4 w-4 text-slate-400" /> Expenses
            </Link>
            <Link href="/dashboard" className="px-3.5 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-900 transition-colors flex items-center gap-2">
              <PieChart className="h-4 w-4 text-slate-400" /> Analytics
            </Link>
            <Link href="/budgets" className="px-3.5 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-900 transition-colors flex items-center gap-2">
              <Wallet className="h-4 w-4 text-slate-400" /> Budgets
            </Link>
            <Link href="/categories" className="px-3.5 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-900 transition-colors flex items-center gap-2">
              <LayoutDashboard className="h-4 w-4 text-slate-400" /> Categories
            </Link>
          </nav>

          {/* User Menu */}
          <div className="flex items-center gap-3">
            <Link href="/settings" className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all text-xs text-slate-300">
              <div className="h-6 w-6 rounded-full bg-brand-500/20 text-brand-400 flex items-center justify-center font-bold text-[10px]">
                {displayName.charAt(0).toUpperCase()}
              </div>
              <span className="hidden sm:inline-block font-medium truncate max-w-[100px]">{displayName}</span>
              <Settings className="h-3.5 w-3.5 text-slate-400" />
            </Link>

            <form action="/api/auth/signout" method="post">
              <button type="submit" title="Sign out" className="p-2 rounded-xl text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors">
                <LogOut className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Main Page Container */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6">
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 border-t border-slate-800/80 bg-slate-950/90 backdrop-blur-xl px-2 py-2 flex justify-around items-center">
        <Link href="/" className="flex flex-col items-center gap-1 p-2 text-brand-500 font-medium text-[11px]">
          <Mic className="h-5 w-5" />
          <span>Log</span>
        </Link>
        <Link href="/transactions" className="flex flex-col items-center gap-1 p-2 text-slate-400 hover:text-slate-200 font-medium text-[11px]">
          <ReceiptText className="h-5 w-5" />
          <span>Expenses</span>
        </Link>
        <Link href="/dashboard" className="flex flex-col items-center gap-1 p-2 text-slate-400 hover:text-slate-200 font-medium text-[11px]">
          <PieChart className="h-5 w-5" />
          <span>Stats</span>
        </Link>
        <Link href="/budgets" className="flex flex-col items-center gap-1 p-2 text-slate-400 hover:text-slate-200 font-medium text-[11px]">
          <Wallet className="h-5 w-5" />
          <span>Budgets</span>
        </Link>
        <Link href="/settings" className="flex flex-col items-center gap-1 p-2 text-slate-400 hover:text-slate-200 font-medium text-[11px]">
          <Settings className="h-5 w-5" />
          <span>Settings</span>
        </Link>
      </nav>
    </div>
  );
}
