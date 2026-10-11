'use client';

import React, { useState, useRef } from 'react';
import { Camera, Upload, X, Loader2, Sparkles, AlertCircle, CheckCircle2, FileText, Image as ImageIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ReceiptScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onReceiptScanned: (result: { receipt: any; items: any[]; summary: string }) => void;
}

export function ReceiptScannerModal({
  isOpen,
  onClose,
  onReceiptScanned,
}: ReceiptScannerModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file (JPG, PNG, WebP).');
      return;
    }

    if (file.size > 12 * 1024 * 1024) {
      setErrorMsg('Image size exceeds 12MB. Please select a smaller photo.');
      return;
    }

    setErrorMsg(null);
    setSelectedFile(file);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);

    // Auto trigger scanning
    scanReceipt(file);
  };

  const scanReceipt = async (file: File) => {
    setIsScanning(true);
    setErrorMsg(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/receipt/scan', {
        method: 'POST',
        body: formData,
      });

      const json = await res.json();

      if (!res.ok || json.error) {
        throw new Error(json.error?.message || 'Failed to analyze receipt. Please try another photo.');
      }

      if (!json.data || !json.data.items || json.data.items.length === 0) {
        throw new Error('No legible expense or total found in this image. Please ensure good lighting and text clarity.');
      }

      // Successful scan!
      onReceiptScanned(json.data);
      handleClose();
    } catch (err: any) {
      console.error('[Receipt Scanner Error]:', err);
      setErrorMsg(err.message || 'Error processing receipt photo');
    } finally {
      setIsScanning(false);
    }
  };

  const handleClose = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    setIsScanning(false);
    setErrorMsg(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/95 p-5 sm:p-6 shadow-2xl backdrop-blur-xl">
        {/* Close Button */}
        <button
          onClick={handleClose}
          disabled={isScanning}
          className="absolute right-4 top-4 rounded-xl p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-all disabled:opacity-40"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 pb-4 border-b border-slate-800/80">
          <div className="h-10 w-10 rounded-2xl bg-gradient-to-tr from-brand-600 to-emerald-400 flex items-center justify-center shadow-lg shadow-brand-500/20 text-slate-950">
            <Camera className="h-5 w-5 stroke-[2.5]" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
              Scan Receipt / Bill
              <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded-md bg-brand-500/10 text-brand-300 border border-brand-500/25">
                AI Vision
              </span>
            </h3>
            <p className="text-xs text-slate-400">
              Snap a bill to extract store, amount, date & items
            </p>
          </div>
        </div>

        {/* Content Body */}
        <div className="mt-5 space-y-4">
          {/* Hidden file inputs */}
          <input
            type="file"
            ref={cameraInputRef}
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleFileChange}
          />
          <input
            type="file"
            ref={fileInputRef}
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />

          {/* Preview & Scanner Area */}
          {previewUrl ? (
            <div className="relative rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 flex flex-col items-center justify-center max-h-[320px] aspect-[4/3] group">
              <img
                src={previewUrl}
                alt="Receipt preview"
                className="w-full h-full object-contain"
              />

              {/* Animated Laser Scanning Beam */}
              {isScanning && (
                <div className="absolute inset-0 pointer-events-none overflow-hidden">
                  <div className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-brand-400 to-transparent shadow-[0_0_15px_3px_rgba(34,197,94,0.7)] animate-laser-scan" />
                  <div className="absolute inset-0 bg-brand-500/5 backdrop-brightness-110" />
                  <div className="absolute bottom-3 inset-x-3 rounded-xl bg-slate-950/85 backdrop-blur-md border border-brand-500/30 p-2.5 flex items-center justify-center gap-2 text-xs font-bold text-brand-300 shadow-xl">
                    <Loader2 className="h-4 w-4 animate-spin text-brand-400" />
                    Analyzing receipt with AI Vision...
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {/* Take Photo Button */}
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="flex flex-col items-center justify-center gap-3 p-5 rounded-2xl border-2 border-dashed border-slate-800 bg-slate-950/40 hover:border-brand-500/50 hover:bg-slate-900/60 active:scale-98 transition-all group cursor-pointer text-center"
              >
                <div className="h-12 w-12 rounded-2xl bg-brand-500/10 text-brand-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Camera className="h-6 w-6 stroke-[2]" />
                </div>
                <div>
                  <div className="text-sm font-bold text-white group-hover:text-brand-300 transition-colors">
                    Take Photo
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Use camera
                  </div>
                </div>
              </button>

              {/* Upload Photo Button */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex flex-col items-center justify-center gap-3 p-5 rounded-2xl border-2 border-dashed border-slate-800 bg-slate-950/40 hover:border-brand-500/50 hover:bg-slate-900/60 active:scale-98 transition-all group cursor-pointer text-center"
              >
                <div className="h-12 w-12 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Upload className="h-6 w-6 stroke-[2]" />
                </div>
                <div>
                  <div className="text-sm font-bold text-white group-hover:text-emerald-300 transition-colors">
                    Upload File
                  </div>
                  <div className="text-[11px] text-slate-400">
                    From gallery / disk
                  </div>
                </div>
              </button>
            </div>
          )}

          {/* Error Message */}
          {errorMsg && (
            <div className="p-3.5 rounded-2xl border border-red-500/30 bg-red-500/10 flex items-start gap-2.5 text-xs text-red-200">
              <AlertCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
              <div className="flex-1">
                <span className="font-bold text-red-300">Scan failed: </span>
                {errorMsg}
              </div>
            </div>
          )}

          {/* Action footer */}
          {previewUrl && !isScanning && (
            <div className="flex gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setPreviewUrl(null);
                  setSelectedFile(null);
                  setErrorMsg(null);
                }}
                className="flex-1 border-slate-800 text-slate-300 hover:bg-slate-800"
              >
                Retake
              </Button>
              <Button
                type="button"
                onClick={() => selectedFile && scanReceipt(selectedFile)}
                className="flex-1 bg-gradient-to-r from-brand-500 to-emerald-400 hover:from-brand-600 hover:to-emerald-500 text-slate-950 font-bold"
              >
                Re-scan
              </Button>
            </div>
          )}

          <div className="pt-1 text-center">
            <span className="text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
              <Sparkles className="h-3 w-3 text-brand-400" />
              Supports Restaurant bills, Supermarket slips & UPI screenshots
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
