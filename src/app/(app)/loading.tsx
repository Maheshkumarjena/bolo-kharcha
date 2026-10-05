import { Loader2 } from 'lucide-react';

export default function AppLoading() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-48 rounded bg-slate-800 animate-pulse" />
          <div className="h-4 w-72 max-w-full rounded bg-slate-900 animate-pulse" />
        </div>
        <Loader2 className="h-5 w-5 animate-spin text-brand-400" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[0, 1, 2].map((item) => (
          <div key={item} className="h-28 rounded-2xl border border-slate-800 bg-slate-900/60 animate-pulse" />
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="h-72 rounded-2xl border border-slate-800 bg-slate-900/50 animate-pulse" />
        <div className="h-72 rounded-2xl border border-slate-800 bg-slate-900/50 animate-pulse" />
      </div>
    </div>
  );
}
