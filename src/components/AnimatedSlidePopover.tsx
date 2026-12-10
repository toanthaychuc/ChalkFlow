import React, { useEffect, useState } from 'react';
import { getFpsTimingFunction, getGlobalTargetFps } from '../core/utils/fpsMotion';
import { useAppStore } from '../store/useAppStore';

export type SlideEdge = 'top' | 'bottom' | 'left' | 'right';

export function useTargetFps() {
  return useAppStore((s) => s.targetFps);
}

export function useSlidePresence(open: boolean, exitDurationMs = 200): {
  mounted: boolean;
  visible: boolean;
} {
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);

  // Step 1: handle mount on open & exit transition + delayed unmount on close
  useEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    setVisible(false);
    const timer = window.setTimeout(() => setMounted(false), exitDurationMs);
    return () => window.clearTimeout(timer);
  }, [open, exitDurationMs]);

  // Step 2: only trigger GPU transition AFTER the initial hidden DOM state has committed & painted
  useEffect(() => {
    if (!open || !mounted) return;
    let raf1 = 0;
    let raf2 = 0;
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setVisible(true);
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, [open, mounted]);

  return { mounted, visible };
}

/**
 * Pure GPU-composited transform (translate3d + scale) & opacity styles paced at the
 * active target FPS (120 / 90 / 60). Explicitly uses `transform` CSS property so
 * Tailwind v4 standalone `translate`/`scale` never bypasses `transitionProperty`.
 */
export function getSlideMotionStyle(
  edge: SlideEdge,
  visible: boolean,
  fps = getGlobalTargetFps()
): React.CSSProperties {
  const durationMs = visible ? 260 : 190;
  const transitionTimingFunction = getFpsTimingFunction(
    durationMs,
    visible ? 'enter' : 'exit',
    fps
  );
  const transitionDuration = `${durationMs}ms`;

  let hiddenTransform = 'translate3d(0, -24px, 0) scale(0.96)';
  if (edge === 'bottom') hiddenTransform = 'translate3d(0, 24px, 0) scale(0.96)';
  else if (edge === 'left') hiddenTransform = 'translate3d(-28px, 0, 0) scale(0.96)';
  else if (edge === 'right') hiddenTransform = 'translate3d(28px, 0, 0) scale(0.96)';

  return {
    transform: visible ? 'translate3d(0, 0, 0) scale(1)' : hiddenTransform,
    opacity: visible ? 1 : 0,
    transitionProperty: 'transform, opacity',
    transitionDuration,
    transitionTimingFunction,
    willChange: 'transform, opacity',
    pointerEvents: visible ? 'auto' : 'none',
  };
}

export function getModalBackdropStyle(
  visible: boolean,
  fps = getGlobalTargetFps()
): React.CSSProperties {
  const durationMs = visible ? 240 : 180;
  return {
    opacity: visible ? 1 : 0,
    transitionProperty: 'opacity',
    transitionDuration: `${durationMs}ms`,
    transitionTimingFunction: getFpsTimingFunction(durationMs, 'enter', fps),
    pointerEvents: visible ? 'auto' : 'none',
  };
}

export function getModalDialogStyle(
  visible: boolean,
  fps = getGlobalTargetFps()
): React.CSSProperties {
  const durationMs = visible ? 280 : 180;
  return {
    transform: visible ? 'translate3d(0, 0, 0) scale(1)' : 'translate3d(0, 18px, 0) scale(0.94)',
    opacity: visible ? 1 : 0,
    transitionProperty: 'transform, opacity',
    transitionDuration: `${durationMs}ms`,
    transitionTimingFunction: getFpsTimingFunction(
      durationMs,
      visible ? 'enter' : 'exit',
      fps
    ),
    willChange: 'transform, opacity',
  };
}

interface AnimatedSlidePopoverProps {
  open: boolean;
  edge?: SlideEdge;
  wrapperClassName?: string;
  wrapperStyle?: React.CSSProperties;
  className?: string;
  children: React.ReactNode;
}

export const AnimatedSlidePopover: React.FC<AnimatedSlidePopoverProps> = ({
  open,
  edge = 'top',
  wrapperClassName = '',
  wrapperStyle,
  className = '',
  children,
}) => {
  const targetFps = useTargetFps();
  const { mounted, visible } = useSlidePresence(open, 200);
  if (!mounted) return null;

  return (
    <div
      data-chalkflow-ui="true"
      style={wrapperStyle}
      className={wrapperClassName}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div style={getSlideMotionStyle(edge, visible, targetFps)} className={className}>
        {children}
      </div>
    </div>
  );
};
