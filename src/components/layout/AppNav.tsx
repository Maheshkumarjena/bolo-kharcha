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
    <nav className="hidden md:flex items-center rounded-xl border border-slate-800/80 bg-slate-950/60 p-1 text-sm font-medium backdrop-blur-md">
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
            className={`flex items-center gap-2 rounded-lg px-3.5 py-2 transition-all ${
              active
                ? 'bg-slate-800 text-white font-bold shadow-sm'
                : 'text-slate-400 hover:bg-slate-900/80 hover:text-slate-100'
            }`}
          >
            <Icon className={`h-4 w-4 ${active ? 'text-brand-400' : 'text-slate-400'}`} />
            {item.desktopLabel}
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
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 border-t border-slate-800/90 bg-slate-950/95 px-3 pt-2 pb-[calc(0.6rem+env(safe-area-inset-bottom))] backdrop-blur-2xl shadow-2xl">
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
                className="flex flex-col items-center gap-0.5 -mt-5"
              >
                <div
                  className={`h-12 w-12 rounded-full flex items-center justify-center shadow-lg transition-transform active:scale-95 ${
                    active
                      ? 'bg-brand-500 text-slate-950 shadow-brand-500/30 ring-4 ring-brand-500/20'
                      : 'bg-brand-500/90 text-slate-950 shadow-brand-500/20'
                  }`}
                >
                  <Icon className="h-6 w-6 stroke-[2.5]" />
                </div>
                <span className={`text-[10px] font-black uppercase ${active ? 'text-brand-300' : 'text-slate-400'}`}>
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
              className={`flex flex-col items-center gap-1 rounded-xl px-2.5 py-1.5 min-w-[56px] min-h-[44px] justify-center transition-all ${
                active
                  ? 'bg-brand-500/15 text-brand-300 font-bold'
                  : 'text-slate-400 hover:text-slate-200 active:bg-slate-900'
              }`}
            >
              <Icon className={`h-5 w-5 ${active ? 'text-brand-400' : 'text-slate-400'}`} />
              <span className="text-[10px] font-semibold">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
