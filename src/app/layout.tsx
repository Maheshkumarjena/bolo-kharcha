import type { Metadata } from 'next';
import { Analytics } from '@vercel/analytics/next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Bolo-Kharcha — AI Voice Expense Tracker for India',
  description: "Say it once. It's logged. Fastest voice expense tracker for Hinglish, English, and Hindi.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="bg-slate-950 text-slate-100 min-h-screen antialiased">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
