'use client';

import React from 'react';
import { RotateCcw, X, CheckCircle2 } from 'lucide-react';

interface ToastProps {
  message: string;
  onUndo?: () => void;
  onClose: () => void;
}

export function Toast({ message, onUndo, onClose }: ToastProps) {
  return (
    <div className="fixed bottom-20 md:bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl animate-in slide-in-from-bottom-5 duration-300">
      <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
      <span className="text-sm font-medium text-slate-100">{message}</span>
      {onUndo && (
        <button
          onClick={onUndo}
          className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-brand-500/20 text-brand-400 border border-brand-500/30 text-xs font-bold hover:bg-brand-500/30 transition-colors"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Undo
        </button>
      )}
      <button
        onClick={onClose}
        className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
