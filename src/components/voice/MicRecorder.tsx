'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Mic, Square, Loader2, Send, Sparkles, Volume2, AlertCircle } from 'lucide-react';

interface MicRecorderProps {
  onTranscript: (transcript: string) => Promise<void>;
  disabled?: boolean;
}

export function MicRecorder({ onTranscript, disabled = false }: MicRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [textInput, setTextInput] = useState('');
  const [statusText, setStatusText] = useState<string>('Hold or tap to speak');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const stopRecording = useCallback(async () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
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
    setStatusText('Listening...');
    setRecordingTime(0);
    audioChunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      let mimeType = 'audio/webm';
      if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        mimeType = 'audio/webm;codecs=opus';
      } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
        mimeType = 'audio/mp4';
      }

      const mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });

        if (audioBlob.size < 3000) {
          setErrorMsg('Recording was too short. Please hold the mic button while speaking.');
          setStatusText('Hold or tap to speak');
          return;
        }

        setIsProcessing(true);
        setStatusText('Transcribing audio...');

        try {
          const ext = mimeType.includes('mp4') ? 'm4a' : 'webm';
          const formData = new FormData();
          formData.append('file', audioBlob, `speech.${ext}`);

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
          setStatusText('Hold or tap to speak');
        }
      };

      mediaRecorder.start(100);
      setIsRecording(true);

      timerRef.current = setInterval(() => {
        setRecordingTime((t) => {
          if (t >= 29) {
            stopRecording();
            return 30;
          }
          return t + 1;
        });
      }, 1000);
    } catch (err: any) {
      setErrorMsg('Microphone access denied or not available.');
      setStatusText('Mic unavailable');
    }
  }, [stopRecording, onTranscript]);

  // Spacebar Desktop Shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        if (!isRecording && !isProcessing) {
          startRecording();
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        if (isRecording) {
          stopRecording();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [isRecording, isProcessing, startRecording, stopRecording]);

  const handleTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim() || isProcessing) return;

    setErrorMsg(null);
    setIsProcessing(true);
    setStatusText('Parsing text...');

    try {
      await onTranscript(textInput.trim());
      setTextInput('');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to process text');
    } finally {
      setIsProcessing(false);
      setStatusText('Hold or tap to speak');
    }
  };

  return (
    <div className="flex flex-col items-center space-y-6 w-full max-w-md mx-auto">
      {/* Error Message */}
      {errorMsg && (
        <div className="w-full p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Mic Button & Waveform Container */}
      <div className="flex flex-col items-center justify-center relative py-4">
        {/* Pulsing Waveform Ring when recording */}
        {isRecording && (
          <div className="absolute w-52 h-52 rounded-full bg-red-500/20 animate-pulse-wave pointer-events-none" />
        )}

        <button
          type="button"
          onMouseDown={startRecording}
          onMouseUp={stopRecording}
          onTouchStart={startRecording}
          onTouchEnd={stopRecording}
          disabled={disabled || isProcessing}
          className={`relative group h-36 w-36 rounded-full border-4 transition-all duration-300 flex flex-col items-center justify-center cursor-pointer shadow-2xl ${
            isRecording
              ? 'mic-active-gradient border-red-500 scale-105 shadow-red-500/40'
              : isProcessing
              ? 'bg-slate-900 border-brand-500/50 opacity-80'
              : 'mic-gradient border-slate-950 shadow-brand-500/30 hover:scale-105 active:scale-95'
          }`}
        >
          <div className="h-full w-full rounded-full bg-slate-950/20 backdrop-blur-sm flex flex-col items-center justify-center space-y-1 text-slate-950">
            {isProcessing ? (
              <Loader2 className="h-12 w-12 text-white animate-spin" />
            ) : isRecording ? (
              <Square className="h-12 w-12 fill-white text-white animate-pulse" />
            ) : (
              <Mic className="h-12 w-12 stroke-[2.3] text-slate-950 drop-shadow-md group-hover:scale-110 transition-transform" />
            )}
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-950">
              {isRecording ? `${recordingTime}s` : isProcessing ? 'Processing...' : 'Hold / Tap'}
            </span>
          </div>
        </button>

        {/* Status text */}
        <p className="text-xs font-semibold text-slate-300 mt-4 flex items-center gap-1.5">
          {isRecording && <span className="h-2 w-2 rounded-full bg-red-500 animate-ping" />}
          {statusText}
        </p>
      </div>

      {/* Desktop Spacebar shortcut hint */}
      <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
        <kbd className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-mono">
          Space
        </kbd>
        <span>Hold spacebar anywhere to record</span>
      </div>

      {/* Text Fallback Box */}
      <form onSubmit={handleTextSubmit} className="w-full flex gap-2 pt-2">
        <Input
          type="text"
          placeholder="Or type here: '40 ka breakfast aur 15 ka chai'"
          value={textInput}
          onChange={(e) => setTextInput(e.target.value)}
          disabled={disabled || isRecording || isProcessing}
          className="bg-slate-900/80 border-slate-800 text-sm"
        />
        <Button
          type="submit"
          disabled={disabled || !textInput.trim() || isProcessing}
          className="shrink-0"
        >
          {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </Button>
      </form>
    </div>
  );
}
