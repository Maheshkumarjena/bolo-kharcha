import React from 'react';
import Link from 'next/link';
import { LogOut, Mic, Settings } from 'lucide-react';
import { DesktopNav, MobileNav } from '@/components/layout/AppNav';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen text-slate-100 flex flex-col pb-24 md:pb-0 selection:bg-brand-500/20">
      {/* Top Header */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-15 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          <Link href="/" className="flex items-center gap-2 sm:gap-2.5 group shrink-0">
            <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-gradient-to-tr from-brand-600 to-emerald-400 flex items-center justify-center shadow-md shadow-emerald-500/20 group-hover:scale-105 transition-transform">
              <Mic className="h-4 w-4 sm:h-4.5 sm:w-4.5 text-slate-950 stroke-[2.5]" />
            </div>
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="font-black text-base sm:text-lg tracking-tight bg-gradient-to-r from-white via-slate-100 to-slate-300 bg-clip-text text-transparent">
                Bolo-Kharcha
              </span>
              <span className="hidden min-[400px]:inline-block text-[9px] font-extrabold tracking-wide text-brand-300 uppercase px-1.5 py-0.5 rounded-md bg-brand-500/10 border border-brand-500/25">
                Voice AI
              </span>
            </div>
          </Link>

          {/* Desktop Nav Links */}
          <DesktopNav />

          {/* User Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <Link
              href="/settings"
              className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 py-1.5 rounded-xl border border-slate-800 bg-slate-900/80 hover:border-slate-700 active:scale-95 transition-all text-xs text-slate-300 whitespace-nowrap"
            >
              <div className="h-5.5 w-5.5 sm:h-6 sm:w-6 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center font-bold text-[10px] border border-emerald-500/20 shrink-0">
                U
              </div>
              <span className="hidden lg:inline-block font-medium truncate max-w-[90px]">Account</span>
              <Settings className="h-3.5 w-3.5 text-slate-400" />
            </Link>

            <form action="/api/auth/signout" method="post" className="shrink-0">
              <button
                type="submit"
                title="Sign out"
                className="p-1.5 sm:p-2 rounded-xl text-slate-400 hover:text-red-400 hover:bg-red-500/10 active:scale-95 transition-all"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Main Page Container */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-3.5 sm:px-6 py-4 sm:py-7">
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      <MobileNav />
    </div>
  );
}

