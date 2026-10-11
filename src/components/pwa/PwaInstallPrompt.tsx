'use client';

import React, { useEffect, useState } from 'react';
import { Download, X, Smartphone, Share2, Sparkles, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstallable, setIsInstallable] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    // 1. Register Service Worker
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => {
          console.log('[PWA] ServiceWorker registered with scope:', reg.scope);
        })
        .catch((err) => {
          console.warn('[PWA] ServiceWorker registration failed:', err);
        });
    }

    // 2. Check if already running as installed standalone PWA
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;

    if (isStandalone) {
      return;
    }

    // 3. Check dismissed flag in localStorage
    const hasDismissed = localStorage.getItem('bolo_kharcha_pwa_dismissed');
    if (hasDismissed) {
      return;
    }

    // 4. Detect iOS
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent);
    setIsIos(isIosDevice);

    if (isIosDevice) {
      // Show install prompt on iOS after a short delay
      const timer = setTimeout(() => {
        setIsInstallable(true);
      }, 3000);
      return () => clearTimeout(timer);
    }

    // 5. Chromium beforeinstallprompt
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsInstallable(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, []);

  const handleInstallClick = async () => {
    if (isIos) {
      setShowIosGuide(true);
      return;
    }

    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    console.log(`[PWA] Install prompt outcome: ${outcome}`);

    setDeferredPrompt(null);
    setIsInstallable(false);
  };

  const handleDismiss = () => {
    setIsInstallable(false);
    setShowIosGuide(false);
    setDismissed(true);
    localStorage.setItem('bolo_kharcha_pwa_dismissed', 'true');
  };

  if (!isInstallable || dismissed) return null;

  return (
    <div className="fixed bottom-18 md:bottom-5 left-3 right-3 sm:left-auto sm:right-5 sm:max-w-sm z-50 animate-in slide-in-from-bottom duration-300">
      <div className="relative rounded-2xl border border-emerald-500/30 bg-slate-900/95 p-4 shadow-2xl backdrop-blur-xl">
        {/* Dismiss Button */}
        <button
          onClick={handleDismiss}
          className="absolute right-3 top-3 rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white transition-all"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Header Content */}
        <div className="flex items-start gap-3 pr-6">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-brand-600 to-emerald-400 flex items-center justify-center shadow-lg shadow-emerald-500/20 text-slate-950 shrink-0">
            <Smartphone className="h-5 w-5 stroke-[2.5]" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-white">Install Bolo-Kharcha</span>
              <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.2 rounded-md bg-brand-500/10 text-brand-300 border border-brand-500/20">
                App
              </span>
            </div>
            <p className="text-[11px] text-slate-400 leading-tight">
              Add to your home screen for fastest 1-tap voice logging and offline access.
            </p>
          </div>
        </div>

        {/* iOS Helper Instructions */}
        {showIosGuide && (
          <div className="mt-3 p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-300 space-y-1 animate-in fade-in">
            <div className="flex items-center gap-1 text-brand-400 font-bold">
              <Share2 className="h-3.5 w-3.5" /> Steps for iPhone / iPad:
            </div>
            <ol className="list-decimal list-inside space-y-0.5 text-slate-400">
              <li>Tap the <strong className="text-white">Share</strong> button in Safari toolbar</li>
              <li>Scroll down and tap <strong className="text-white">Add to Home Screen</strong></li>
            </ol>
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-3 flex items-center gap-2">
          {!showIosGuide && (
            <Button
              onClick={handleInstallClick}
              size="sm"
              className="flex-1 bg-gradient-to-r from-brand-500 to-emerald-400 hover:from-brand-600 hover:to-emerald-500 text-slate-950 font-black text-xs rounded-xl shadow-md"
            >
              <Download className="h-3.5 w-3.5 mr-1.5" />
              {isIos ? 'How to Install' : 'Install App'}
            </Button>
          )}

          <Button
            onClick={handleDismiss}
            variant="ghost"
            size="sm"
            className="text-xs text-slate-400 hover:text-white"
          >
            Not now
          </Button>
        </div>
      </div>
    </div>
  );
}
