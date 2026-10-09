'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AlertCircle, Loader2, Mic, Send, Square, Sparkles } from 'lucide-react';

interface MicRecorderProps {
  onTranscript: (transcript: string) => Promise<void>;
  disabled?: boolean;
}

const MAX_RECORDING_SECONDS = 10;

const QUICK_CHIPS = [
  '40 ka chai',
  '350 Swiggy order',
  '500 ka petrol',
  '80 auto fare',
  '120 grocery items',
];

function getBestSupportedMimeType(): string {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') return '';
  
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/m4a',
    'audio/aac',
    'audio/ogg',
    'audio/wav',
  ];

  for (const candidate of candidates) {
    if (MediaRecorder.isTypeSupported(candidate)) {
      return candidate;
    }
  }

  return '';
}

export function MicRecorder({ onTranscript, disabled = false }: MicRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [textInput, setTextInput] = useState('');
  const [statusText, setStatusText] = useState<string>('Tap mic to start recording');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const recordingStartedAtRef = useRef<number>(0);

  const stopRecording = useCallback(async () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        if (typeof mediaRecorderRef.current.requestData === 'function') {
          mediaRecorderRef.current.requestData();
        }
      } catch (e) {
        // Ignore if requestData not supported in some browser versions
      }
      mediaRecorderRef.current.stop();
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsRecording(false);
  }, []);

  const startRecording = useCallback(async () => {
    setErrorMsg(null);
    setStatusText('Listening... Tap mic to stop');
    setRecordingTime(0);
    audioChunksRef.current = [];
    recordingStartedAtRef.current = Date.now();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = getBestSupportedMimeType();

      const options = mimeType ? { mimeType } : undefined;
      const mediaRecorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());

        const actualType = mediaRecorder.mimeType || mimeType || 'audio/webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: actualType });

        if (audioBlob.size < 800) {
          setErrorMsg('Recording was too short or empty. Tap mic to try again.');
          setStatusText('Tap mic to start recording');
          return;
        }

        setIsProcessing(true);
        setStatusText('Transcribing audio...');

        try {
          const lowerType = actualType.toLowerCase();
          let ext = 'webm';
          if (lowerType.includes('mp4') || lowerType.includes('m4a') || lowerType.includes('aac') || lowerType.includes('3gpp')) {
            ext = 'm4a';
          } else if (lowerType.includes('wav')) {
            ext = 'wav';
          } else if (lowerType.includes('ogg')) {
            ext = 'ogg';
          }

          const durationSeconds = Math.max(1, Math.ceil((Date.now() - recordingStartedAtRef.current) / 1000));
          const formData = new FormData();
          formData.append('file', audioBlob, `speech.${ext}`);
          formData.append('duration_seconds', String(durationSeconds));

          const res = await fetch('/api/voice/transcribe', {
            method: 'POST',
            body: formData,
          });

          const json = await res.json();
          if (!res.ok || json.error) {
            throw new Error(json.error?.message || 'Failed to transcribe');
          }

          const transcript = json.data?.transcript;
          if (transcript) {
            setStatusText('Parsing expenses...');
            await onTranscript(transcript);
          } else {
            setErrorMsg("Couldn't hear clearly, please try again.");
          }
        } catch (err: any) {
          setErrorMsg(err.message || 'Transcription error occurred');
        } finally {
          setIsProcessing(false);
          setStatusText('Tap mic to start recording');
        }
      };

      mediaRecorder.start(100);
      setIsRecording(true);

      timerRef.current = setInterval(() => {
        setRecordingTime((t) => {
          if (t >= MAX_RECORDING_SECONDS - 1) {
            stopRecording();
            return MAX_RECORDING_SECONDS;
          }
          return t + 1;
        });
      }, 1000);
    } catch (err: any) {
      console.error('Mic error:', err);
      setErrorMsg('Microphone access denied or not available.');
      setStatusText('Mic unavailable');
    }
  }, [stopRecording, onTranscript]);

  const handleToggleRecording = () => {
    if (disabled || isProcessing) return;
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  // Spacebar Desktop Shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        handleToggleRecording();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isRecording, isProcessing, handleToggleRecording]);

  const handleChipClick = (chipText: string) => {
    if (disabled || isProcessing) return;
    setTextInput(chipText);
    processText(chipText);
  };

  const processText = async (queryText: string) => {
    setErrorMsg(null);
    setIsProcessing(true);
    setStatusText('Parsing expenses...');
    try {
      await onTranscript(queryText);
      setTextInput('');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to process text');
    } finally {
      setIsProcessing(false);
      setStatusText('Tap mic to start recording');
    }
  };

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim() || isProcessing) return;
    processText(textInput.trim());
  };

  return (
    <div className="flex flex-col items-center space-y-5 w-full max-w-md mx-auto">
      {/* Error Message */}
      {errorMsg && (
        <div className="w-full p-3.5 rounded-2xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs flex items-center gap-2.5 shadow-sm">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
          <span className="leading-snug">{errorMsg}</span>
        </div>
      )}

      {/* Mic Button & Waveform Container */}
      <div className="flex flex-col items-center justify-center relative py-1">
        {/* Outer glowing ambient rings */}
        <div className={`absolute h-36 w-36 sm:h-40 sm:w-40 rounded-full transition-all duration-300 pointer-events-none ${
          isRecording
            ? 'bg-red-500/25 animate-ping'
            : isProcessing
            ? 'bg-brand-500/15 animate-pulse'
            : 'bg-emerald-500/10 blur-xl'
        }`} />

        <button
          type="button"
          onClick={handleToggleRecording}
          disabled={disabled || isProcessing}
          aria-label={isRecording ? 'Stop recording' : 'Start recording'}
          className={`relative group h-28 w-28 sm:h-32 sm:w-32 rounded-full border transition-all duration-300 flex flex-col items-center justify-center cursor-pointer shadow-2xl select-none active:scale-95 ${
            isRecording
              ? 'bg-red-500/20 border-red-500 scale-105 shadow-red-500/40 ring-4 ring-red-500/20'
              : isProcessing
              ? 'bg-slate-900/90 border-brand-500/50 shadow-brand-500/20'
              : 'bg-gradient-to-tr from-brand-600 via-emerald-500 to-green-400 border-emerald-300/40 shadow-emerald-500/30 hover:scale-105'
          }`}
        >
          <div className="h-full w-full rounded-full flex flex-col items-center justify-center space-y-1 text-slate-950 pointer-events-none">
            {isProcessing ? (
              <Loader2 className="h-10 w-10 text-brand-400 animate-spin" />
            ) : isRecording ? (
              <Square className="h-10 w-10 fill-red-400 text-red-400 animate-pulse" />
            ) : (
              <Mic className="h-10 w-10 stroke-[2.5] text-slate-950 transition-transform group-hover:scale-110" />
            )}
            <span className={`text-[10px] font-black uppercase tracking-wider ${
              isRecording ? 'text-red-400' : isProcessing ? 'text-brand-400' : 'text-slate-950 font-extrabold'
            }`}>
              {isRecording ? `${recordingTime}s` : isProcessing ? 'Processing' : 'Tap Mic'}
            </span>
          </div>
        </button>

        {/* Status indicator */}
        <p className="text-xs font-bold text-slate-300 mt-4 flex items-center gap-2">
          {isRecording ? (
            <span className="flex items-center gap-1.5 text-red-400">
              <span className="h-2 w-2 rounded-full bg-red-500 animate-ping" />
              Listening live...
            </span>
          ) : isProcessing ? (
            <span className="text-brand-300 flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 animate-spin" /> AI parsing...
            </span>
          ) : (
            <span className="text-slate-400">{statusText}</span>
          )}
        </p>
      </div>

      {/* Quick Voice Suggestion Chips (Intuitive Mobile UX) */}
      <div className="w-full space-y-2">
        <p className="text-[11px] font-semibold text-slate-400 text-center uppercase tracking-wider">
          Quick suggestions
        </p>
        <div className="flex flex-wrap justify-center gap-1.5">
          {QUICK_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={disabled || isRecording || isProcessing}
              onClick={() => handleChipClick(chip)}
              className="text-xs font-medium px-3 py-1.5 rounded-full bg-slate-900/90 border border-slate-800 text-slate-300 hover:text-emerald-300 hover:border-emerald-500/40 active:scale-95 transition-all shadow-sm"
            >
              "{chip}"
            </button>
          ))}
        </div>
      </div>

      {/* Text Input Fallback */}
      <form onSubmit={handleTextSubmit} className="w-full flex gap-2 pt-1">
        <Input
          type="text"
          placeholder="Or type e.g. '40 chai and 50 auto'"
          value={textInput}
          onChange={(e) => setTextInput(e.target.value)}
          disabled={disabled || isRecording || isProcessing}
          className="text-sm rounded-xl border-slate-800 bg-slate-950/70 focus:border-brand-500 focus:ring-brand-500"
        />
        <Button
          type="submit"
          disabled={disabled || !textInput.trim() || isProcessing}
          className="shrink-0 rounded-xl bg-brand-500 hover:bg-brand-600 text-slate-950 font-bold px-4"
        >
          {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </Button>
      </form>
    </div>
  );
}

