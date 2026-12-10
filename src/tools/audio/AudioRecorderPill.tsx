import React, { useEffect, useRef, useState } from 'react';
import { Download, Mic, Pause, Play, Square, Trash2, X } from 'lucide-react';
import { BACKGROUND_PRESETS } from '../../types/scene';
import { startPacedRafLoop, type PacedRafHandle } from '../../core/utils/fpsMotion';
import { useAppStore } from '../../store/useAppStore';

interface AudioRecorderPillProps {
  open: boolean;
  onClose: () => void;
}

export const AudioRecorderPill: React.FC<AudioRecorderPillProps> = ({ open, onClose }) => {
  const { background } = useAppStore();
  const isDark = BACKGROUND_PRESETS[background.preset]?.isDark ?? true;

  const [status, setStatus] = useState<'idle' | 'recording' | 'paused' | 'recorded'>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [level, setLevel] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafLevelRef = useRef<PacedRafHandle | null>(null);

  const stopMeter = () => {
    if (rafLevelRef.current !== null) {
      rafLevelRef.current.cancel();
      rafLevelRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setLevel(0);
  };

  const stopTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopTimer();
      stopMeter();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  if (!open) return null;

  const startRecording = async () => {
    setErrorMsg(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMsg('Thiết bị không hỗ trợ ghi âm trình duyệt.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          noiseSuppression: true,
          echoCancellation: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;
      chunksRef.current = [];
      setAudioUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });

      const mr = new MediaRecorder(stream);
      mediaRecorderRef.current = mr;
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' });
        setAudioUrl(URL.createObjectURL(blob));
        setStatus('recorded');
        stopTimer();
        stopMeter();
        stream.getTracks().forEach((t) => t.stop());
      };

      // Live audio level meter
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);
      rafLevelRef.current = startPacedRafLoop(() => {
        analyser.getByteFrequencyData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i];
        setLevel(Math.min(1, sum / (buf.length * 90)));
        return true;
      });

      mr.start(250);
      setElapsedSec(0);
      setStatus('recording');
      timerRef.current = window.setInterval(() => {
        setElapsedSec((s) => s + 1);
      }, 1000);
    } catch {
      setErrorMsg('Chưa được cấp quyền micro.');
    }
  };

  const pauseResume = () => {
    const mr = mediaRecorderRef.current;
    if (!mr) return;
    if (status === 'recording' && mr.state === 'recording') {
      mr.pause();
      stopTimer();
      setStatus('paused');
    } else if (status === 'paused' && mr.state === 'paused') {
      mr.resume();
      setStatus('recording');
      timerRef.current = window.setInterval(() => {
        setElapsedSec((s) => s + 1);
      }, 1000);
    }
  };

  const stopRecording = () => {
    const mr = mediaRecorderRef.current;
    if (mr && mr.state !== 'inactive') {
      mr.stop();
    }
  };

  const resetRecorder = () => {
    stopRecording();
    setAudioUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setElapsedSec(0);
    setStatus('idle');
    setErrorMsg(null);
  };

  const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const ss = String(elapsedSec % 60).padStart(2, '0');

  const cardClass = isDark
    ? 'bg-neutral-900/95 border-white/15 text-neutral-100'
    : 'bg-white/95 border-slate-900/15 text-slate-900';

  return (
    <div
      data-chalkflow-ui="true"
      onPointerDown={(e) => e.stopPropagation()}
      className={`fixed bottom-3 right-3 z-40 flex flex-col gap-2 rounded-2xl border p-3 shadow-2xl ${cardClass}`}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs font-bold">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              status === 'recording'
                ? 'animate-pulse bg-rose-500'
                : status === 'paused'
                  ? 'bg-amber-400'
                  : 'bg-[#9f1239]'
            }`}
          />
          <span>Ghi âm bài giảng (Lọc ồn)</span>
          <span className="ml-1 font-mono tabular-nums opacity-75">
            {mm}:{ss}
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            if (status === 'recording' || status === 'paused') stopRecording();
            onClose();
          }}
          className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-current/10"
        >
          <X size={14} />
        </button>
      </div>

      {status === 'recording' && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-current/15">
          <div
            className="h-full rounded-full bg-rose-500 transition-all duration-75"
            style={{ width: `${Math.round(level * 100)}%` }}
          />
        </div>
      )}

      {errorMsg && <div className="text-[11px] text-rose-400">{errorMsg}</div>}

      {status === 'recorded' && audioUrl && (
        <audio controls src={audioUrl} className="h-8 w-64 max-w-[75vw]" />
      )}

      <div className="flex items-center gap-1.5 text-xs">
        {status === 'idle' && (
          <button
            type="button"
            onClick={() => void startRecording()}
            className="flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-500 px-3 font-semibold text-white hover:bg-rose-400"
          >
            <Mic size={14} /> Bắt đầu ghi âm
          </button>
        )}

        {(status === 'recording' || status === 'paused') && (
          <>
            <button
              type="button"
              onClick={pauseResume}
              className="flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-xl border border-current/15 px-3 font-semibold hover:bg-current/10"
            >
              {status === 'recording' ? <Pause size={14} /> : <Play size={14} />}
              {status === 'recording' ? 'Tạm dừng' : 'Tiếp tục'}
            </button>
            <button
              type="button"
              onClick={stopRecording}
              className="flex min-h-[34px] items-center justify-center gap-1 rounded-xl bg-[#6b1420] px-3 font-semibold text-white hover:bg-[#821828]"
            >
              <Square size={13} /> Dừng
            </button>
          </>
        )}

        {status === 'recorded' && audioUrl && (
          <>
            <a
              href={audioUrl}
              download={`chalkflow-bai-giang-${mm}m${ss}s.webm`}
              className="flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-xl bg-emerald-600 px-3 font-semibold text-white hover:bg-emerald-500"
            >
              <Download size={14} /> Tải file ghi âm
            </a>
            <button
              type="button"
              onClick={resetRecorder}
              title="Ghi lại bản mới"
              className="flex h-[34px] w-[34px] items-center justify-center rounded-xl border border-current/15 hover:bg-current/10"
            >
              <Trash2 size={14} />
            </button>
          </>
        )}
      </div>
    </div>
  );
};
