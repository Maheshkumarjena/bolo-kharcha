import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { LogOut, Mic, Settings } from 'lucide-react';
import { DesktopNav, MobileNav } from '@/components/layout/AppNav';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;

  // If Supabase URL is placeholder, mock a user for layout preview
  const isPlaceholder = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').includes('placeholder.supabase.co');
  
  if (!user && !isPlaceholder) {
    redirect('/login');
  }

  const displayName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split('@')[0] ||
    'User';

  return (
    <div className="min-h-screen text-slate-100 flex flex-col pb-20 md:pb-0">
      {/* Top Header */}
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950/82 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="h-9 w-9 rounded-xl bg-brand-500 flex items-center justify-center shadow-sm shadow-brand-500/20 group-hover:bg-brand-400 transition-colors">
              <Mic className="h-[18px] w-[18px] text-slate-950 stroke-[2.5]" />
            </div>
            <div>
              <span className="font-extrabold text-lg tracking-tight text-white">
                Bolo-Kharcha
              </span>
              <span className="hidden sm:inline-block text-[10px] font-semibold text-brand-300 uppercase ml-2 px-1.5 py-0.5 rounded-md bg-brand-500/10 border border-brand-500/20">
                Voice AI
              </span>
            </div>
          </Link>

          {/* Desktop Nav Links */}
          <DesktopNav />

          {/* User Menu */}
          <div className="flex items-center gap-3">
            <Link href="/settings" className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-slate-800 bg-slate-900/70 hover:border-slate-700 transition-colors text-xs text-slate-300">
              <div className="h-6 w-6 rounded-lg bg-brand-500/14 text-brand-300 flex items-center justify-center font-bold text-[10px]">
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
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-7">
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      <MobileNav />
    </div>
  );
}
