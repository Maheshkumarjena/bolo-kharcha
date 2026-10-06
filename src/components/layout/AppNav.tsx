'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRouter } from 'next/navigation';
import { LayoutDashboard, Mic, PieChart, ReceiptText, Settings, Wallet } from 'lucide-react';

const navItems = [
  { href: '/', label: 'Log', desktopLabel: 'Log Voice', icon: Mic },
  { href: '/transactions', label: 'Expenses', desktopLabel: 'Expenses', icon: ReceiptText },
  { href: '/dashboard', label: 'Stats', desktopLabel: 'Analytics', icon: PieChart },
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
    <nav className="hidden md:flex items-center rounded-xl border border-slate-800 bg-slate-950/55 p-1 text-sm font-medium">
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
            className={`flex items-center gap-2 rounded-lg px-3 py-2 transition-colors ${
              active
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100'
            }`}
          >
            <Icon className={`h-4 w-4 ${active ? 'text-brand-400' : 'text-slate-500'}`} />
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
  const mobileItems = [...navItems.slice(0, 4), { href: '/settings', label: 'Settings', desktopLabel: 'Settings', icon: Settings }];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 border-t border-slate-800 bg-slate-950/95 px-2 py-2 backdrop-blur-xl">
      <div className="mx-auto flex max-w-xl items-center justify-around">
        {mobileItems.map((item) => {
          const Icon = item.icon;
          const active = isActivePath(pathname, item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch
              onTouchStart={() => router.prefetch(item.href)}
              className={`flex min-w-14 flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                active ? 'bg-brand-500/12 text-brand-300' : 'text-slate-500 hover:text-slate-200'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
