import React from 'react';

interface PressureProbeCardProps {
  isDark?: boolean;
}

export const PressureProbeCard: React.FC<PressureProbeCardProps> = ({ isDark = false }) => {
  const [probe, setProbe] = React.useState<{
    pointerType: string;
    pressure: number;
    variableDetected: boolean;
  } | null>(null);

  const handleSample = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = e.pressure;
    setProbe((prev) => ({
      pointerType: e.pointerType,
      pressure: p,
      variableDetected:
        Boolean(prev?.variableDetected) ||
        (e.pointerType === 'pen' && Math.abs(p - 0.5) > 0.01 && p > 0),
    }));
  };

  return (
    <div
      onPointerDown={(e) => {
        e.stopPropagation();
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic pointer capture failure
        }
        handleSample(e);
      }}
      onPointerMove={(e) => {
        if (e.buttons === 0) return;
        handleSample(e);
      }}
      className="select-none touch-none rounded-xl border border-dashed border-current/25 bg-current/5 px-3 py-2 text-[11px]"
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="font-medium opacity-80">
          {probe
            ? `Thử lực bút (${probe.pointerType === 'pen' ? 'Bút cảm ứng' : probe.pointerType})`
            : 'Chạm & ấn bút vào đây để kiểm tra lực nhấn'}
        </span>
        <span
          className={`font-bold tabular-nums ${isDark ? 'text-rose-300' : 'text-[#881337]'}`}
        >
          {probe ? `${Math.round(probe.pressure * 100)}%` : '—'}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-current/15">
        <div
          className="h-full rounded-full bg-[#881337] transition-[width] duration-75"
          style={{
            width: `${Math.round((probe?.pressure ?? 0) * 100)}%`,
          }}
        />
      </div>
      {probe && !probe.variableDetected && (
        <div className="mt-1.5 text-[10px] leading-snug text-amber-500">
          Chưa thấy tín hiệu lực nhấn từ driver: hãy bật{' '}
          <span className="font-semibold">Use Windows Ink</span> trong Wacom Tablet Properties
          (Mapping) để bảng vẽ gửi lực nhấn thật.
        </div>
      )}
    </div>
  );
};
