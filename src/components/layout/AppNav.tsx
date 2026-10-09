'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LayoutDashboard, Mic, PieChart, ReceiptText, Settings, Wallet } from 'lucide-react';

const navItems = [
  { href: '/', label: 'Log Voice', desktopLabel: 'Log Voice', icon: Mic, isPrimary: true },
  { href: '/transactions', label: 'Expenses', desktopLabel: 'Expenses', icon: ReceiptText },
  { href: '/dashboard', label: 'Analytics', desktopLabel: 'Analytics', icon: PieChart },
  { href: '/budgets', label: 'Budgets', desktopLabel: 'Budgets', icon: Wallet },
  { href: '/categories', label: 'Categories', desktopLabel: 'Categories', icon: LayoutDashboard },
];

function isActivePath(pathname: string, href: string) {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function DesktopNav() {
  const pathname = usePathname();
  const router = useRouter();

  return (
    <nav className="hidden md:flex items-center rounded-2xl border border-slate-800/80 bg-slate-950/60 p-1.5 text-sm font-medium backdrop-blur-md shadow-inner">
      {navItems.map((item) => {
        const Icon = item.icon;
        const active = isActivePath(pathname, item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch
            onMouseEnter={() => router.prefetch(item.href)}
            onFocus={() => router.prefetch(item.href)}
            className={`flex items-center gap-2 rounded-xl px-3.5 py-2 transition-all duration-200 ${
              active
                ? 'bg-gradient-to-r from-slate-800 to-slate-800/90 text-white font-bold shadow-md shadow-brand-500/5 border border-slate-700/50'
                : 'text-slate-400 hover:bg-slate-900/80 hover:text-slate-100'
            }`}
          >
            <Icon className={`h-4 w-4 transition-colors ${active ? 'text-brand-400' : 'text-slate-400'}`} />
            <span>{item.desktopLabel}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function MobileNav() {
  const pathname = usePathname();
  const router = useRouter();

  const mobileItems = [
    { href: '/', label: 'Speak', icon: Mic, isCenter: true },
    { href: '/transactions', label: 'Expenses', icon: ReceiptText },
    { href: '/dashboard', label: 'Analytics', icon: PieChart },
    { href: '/budgets', label: 'Budgets', icon: Wallet },
    { href: '/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 border-t border-slate-800/80 bg-slate-950/90 px-3 pt-2 pb-[max(0.6rem,env(safe-area-inset-bottom))] backdrop-blur-xl shadow-2xl">
      <div className="mx-auto flex max-w-md items-center justify-around">
        {mobileItems.map((item) => {
          const Icon = item.icon;
          const active = isActivePath(pathname, item.href);

          if (item.isCenter) {
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch
                onTouchStart={() => router.prefetch(item.href)}
                className="flex flex-col items-center gap-1 -mt-6 group focus:outline-none"
              >
                <div className="relative">
                  {/* Glowing background ring */}
                  <div className={`absolute -inset-1 rounded-full blur-md opacity-75 transition-all ${
                    active ? 'bg-gradient-to-r from-emerald-500 to-green-400 opacity-90' : 'bg-emerald-600/40 group-hover:opacity-100'
                  }`} />
                  <div
                    className={`relative h-13 w-13 rounded-full flex items-center justify-center shadow-lg transition-all transform active:scale-90 ${
                      active
                        ? 'bg-gradient-to-tr from-brand-500 to-emerald-400 text-slate-950 shadow-emerald-500/40 ring-4 ring-slate-950'
                        : 'bg-gradient-to-tr from-emerald-500 to-green-400 text-slate-950 shadow-emerald-500/30'
                    }`}
                  >
                    <Icon className="h-6 w-6 stroke-[2.5]" />
                  </div>
                </div>
                <span className={`text-[10px] font-black tracking-wide uppercase transition-colors ${
                  active ? 'text-brand-400 font-extrabold' : 'text-slate-400 group-hover:text-slate-200'
                }`}>
                  {item.label}
                </span>
              </Link>
            );
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch
              onTouchStart={() => router.prefetch(item.href)}
              className={`relative flex flex-col items-center gap-1 rounded-2xl px-3 py-1.5 min-w-[60px] min-h-[48px] justify-center transition-all transform active:scale-95 ${
                active
                  ? 'bg-slate-900/90 text-brand-300 font-bold border border-slate-800/80 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 active:bg-slate-900/60'
              }`}
            >
              <Icon className={`h-5 w-5 transition-transform ${active ? 'text-brand-400 scale-110' : 'text-slate-400'}`} />
              <span className="text-[10px] font-medium tracking-tight">{item.label}</span>
              {active && (
                <span className="absolute -bottom-1 h-1 w-4 rounded-full bg-brand-400 shadow-sm shadow-brand-400/50" />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

