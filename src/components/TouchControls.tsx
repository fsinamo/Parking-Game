import React, {useEffect, useRef, useState} from 'react';
import {ChevronLeft, ChevronRight} from 'lucide-react';

interface TouchControlsProps {
  styleMode: 'wheel' | 'buttons';
  gear: 'P' | 'D' | 'R';
  onSteerChange: (val: number) => void;
  onThrottleChange: (val: number) => void;
  onBrakeReverseChange: (val: number) => void;
  onHandbrakeChange: (pressed: boolean) => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  styleMode,
  gear,
  onSteerChange,
  onThrottleChange,
  onBrakeReverseChange,
  onHandbrakeChange,
}) => {
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const [wheelAngleDeg, setWheelAngleDeg] = useState(0);
  const wheelPointerId = useRef<number | null>(null);
  const lastAngleRef = useRef<number>(0);
  const accumDegRef = useRef<number>(0);
  const animFrameRef = useRef<number | null>(null);

  const [gasActive, setGasActive] = useState(false);
  const [brakeActive, setBrakeActive] = useState(false);
  const [handbrakeActive, setHandbrakeActive] = useState(false);
  const [leftBtn, setLeftBtn] = useState(false);
  const [rightBtn, setRightBtn] = useState(false);

  // Smooth spring-back when wheel is released
  useEffect(() => {
    const step = () => {
      if (wheelPointerId.current === null && Math.abs(accumDegRef.current) > 0.5) {
        accumDegRef.current *= 0.82;
        if (Math.abs(accumDegRef.current) < 1) accumDegRef.current = 0;
        setWheelAngleDeg(accumDegRef.current);
        onSteerChange(Math.max(-1, Math.min(1, accumDegRef.current / 210)));
      }
      animFrameRef.current = requestAnimationFrame(step);
    };
    animFrameRef.current = requestAnimationFrame(step);
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [onSteerChange]);

  // Button-mode steering output
  useEffect(() => {
    if (styleMode !== 'buttons') return;
    if (leftBtn && !rightBtn) onSteerChange(-1);
    else if (rightBtn && !leftBtn) onSteerChange(1);
    else onSteerChange(0);
  }, [leftBtn, rightBtn, styleMode, onSteerChange]);

  const getPointerAngleDeg = (clientX: number, clientY: number) => {
    if (!wheelRef.current) return 0;
    const rect = wheelRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
  };

  const handleWheelDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    wheelPointerId.current = e.pointerId;
    lastAngleRef.current = getPointerAngleDeg(e.clientX, e.clientY);
  };

  const handleWheelMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (wheelPointerId.current !== e.pointerId) return;
    e.preventDefault();
    const cur = getPointerAngleDeg(e.clientX, e.clientY);
    let delta = cur - lastAngleRef.current;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    lastAngleRef.current = cur;

    accumDegRef.current = Math.max(-210, Math.min(210, accumDegRef.current + delta));
    setWheelAngleDeg(accumDegRef.current);
    onSteerChange(accumDegRef.current / 210);
  };

  const handleWheelUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (wheelPointerId.current === e.pointerId) {
      wheelPointerId.current = null;
    }
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex items-end justify-between px-4 pb-4 sm:px-8 sm:pb-6">
      {/* Left Thumb Zone: Steering */}
      <div className="pointer-events-auto touch-none-canvas">
        {styleMode === 'wheel' ? (
          <div
            ref={wheelRef}
            onPointerDown={handleWheelDown}
            onPointerMove={handleWheelMove}
            onPointerUp={handleWheelUp}
            onPointerCancel={handleWheelUp}
            className="relative flex h-36 w-36 cursor-grab items-center justify-center rounded-full bg-slate-900/60 backdrop-blur-md active:cursor-grabbing sm:h-40 sm:w-40"
            aria-label="Setir Sentuh"
          >
            <svg
              viewBox="0 0 120 120"
              className="h-full w-full drop-shadow-lg"
              style={{transform: `rotate(${wheelAngleDeg}deg)`}}
            >
              {/* Outer Rim */}
              <circle
                cx="60"
                cy="60"
                r="50"
                fill="none"
                stroke="#334155"
                strokeWidth="12"
              />
              <circle
                cx="60"
                cy="60"
                r="50"
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="2"
                strokeOpacity="0.3"
              />
              {/* Top Center Marker */}
              <rect x="57" y="4" width="6" height="12" rx="2" fill="#F59E0B" />
              {/* Spokes */}
              <path
                d="M14 58 L46 58 L46 66 L14 66 Z M74 58 L106 58 L106 66 L74 66 Z M55 72 L65 72 L65 106 L55 106 Z"
                fill="#475569"
              />
              {/* Center Hub */}
              <circle cx="60" cy="60" r="16" fill="#1E2730" stroke="#F59E0B" strokeWidth="2.5" />
              <text
                x="60"
                y="64"
                textAnchor="middle"
                fill="#F8FAFC"
                fontSize="11"
                fontWeight="700"
                fontFamily="Outfit, sans-serif"
              >
                P
              </text>
            </svg>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                setLeftBtn(true);
              }}
              onPointerUp={() => setLeftBtn(false)}
              onPointerCancel={() => setLeftBtn(false)}
              className={`flex h-16 w-16 items-center justify-center rounded-2xl border transition-transform ${
                leftBtn
                  ? 'scale-95 border-amber-400 bg-amber-500/30 text-amber-300'
                  : 'border-white/15 bg-slate-900/75 text-slate-200 backdrop-blur-md'
              }`}
              aria-label="Belok Kiri"
            >
              <ChevronLeft className="h-8 w-8" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                setRightBtn(true);
              }}
              onPointerUp={() => setRightBtn(false)}
              onPointerCancel={() => setRightBtn(false)}
              className={`flex h-16 w-16 items-center justify-center rounded-2xl border transition-transform ${
                rightBtn
                  ? 'scale-95 border-amber-400 bg-amber-500/30 text-amber-300'
                  : 'border-white/15 bg-slate-900/75 text-slate-200 backdrop-blur-md'
              }`}
              aria-label="Belok Kanan"
            >
              <ChevronRight className="h-8 w-8" />
            </button>
          </div>
        )}
      </div>

      {/* Right Thumb Zone: Gear, Handbrake, Brake/Reverse & Gas Pedals */}
      <div className="pointer-events-auto flex items-end gap-2.5 touch-none-canvas sm:gap-3.5">
        {/* Gear + Handbrake */}
        <div className="flex flex-col items-center gap-2">
          <div className="flex h-9 w-11 items-center justify-center rounded-lg border border-white/10 bg-slate-900/80 font-mono-nums text-sm font-bold text-amber-400 backdrop-blur-md">
            {gear}
          </div>
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              setHandbrakeActive(true);
              onHandbrakeChange(true);
            }}
            onPointerUp={() => {
              setHandbrakeActive(false);
              onHandbrakeChange(false);
            }}
            onPointerCancel={() => {
              setHandbrakeActive(false);
              onHandbrakeChange(false);
            }}
            className={`flex h-12 w-12 items-center justify-center rounded-xl border text-xs font-bold transition-transform ${
              handbrakeActive
                ? 'scale-95 border-red-400 bg-red-500/40 text-white'
                : 'border-white/15 bg-slate-900/75 text-slate-300 backdrop-blur-md'
            }`}
            aria-label="Rem Tangan"
          >
            REM
          </button>
        </div>

        {/* Brake / Reverse Pedal */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            setBrakeActive(true);
            onBrakeReverseChange(1);
          }}
          onPointerUp={() => {
            setBrakeActive(false);
            onBrakeReverseChange(0);
          }}
          onPointerCancel={() => {
            setBrakeActive(false);
            onBrakeReverseChange(0);
          }}
          className={`flex h-24 w-16 flex-col items-center justify-between rounded-2xl border p-2.5 transition-transform sm:h-28 sm:w-20 ${
            brakeActive
              ? 'scale-95 border-red-400 bg-red-600/45 text-white'
              : 'border-white/15 bg-slate-900/80 text-slate-200 backdrop-blur-md'
          }`}
          aria-label="Rem atau Mundur"
        >
          <span className="h-1.5 w-8 rounded-full bg-red-400/70" />
          <div className="flex flex-col gap-1.5 w-full px-1">
            <div className="h-1 w-full rounded bg-white/20" />
            <div className="h-1 w-full rounded bg-white/20" />
            <div className="h-1 w-full rounded bg-white/20" />
          </div>
          <span className="text-[11px] font-semibold tracking-wide">MUNDUR</span>
        </button>

        {/* Accelerator Gas Pedal */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            setGasActive(true);
            onThrottleChange(1);
          }}
          onPointerUp={() => {
            setGasActive(false);
            onThrottleChange(0);
          }}
          onPointerCancel={() => {
            setGasActive(false);
            onThrottleChange(0);
          }}
          className={`flex h-28 w-16 flex-col items-center justify-between rounded-2xl border p-2.5 transition-transform sm:h-32 sm:w-20 ${
            gasActive
              ? 'scale-95 border-emerald-400 bg-emerald-600/45 text-white'
              : 'border-white/15 bg-slate-900/80 text-slate-200 backdrop-blur-md'
          }`}
          aria-label="Pedal Gas"
        >
          <span className="h-1.5 w-8 rounded-full bg-emerald-400/80" />
          <div className="flex flex-col gap-2 w-full px-1">
            <div className="h-1 w-full rounded bg-white/20" />
            <div className="h-1 w-full rounded bg-white/20" />
            <div className="h-1 w-full rounded bg-white/20" />
            <div className="h-1 w-full rounded bg-white/20" />
          </div>
          <span className="text-[11px] font-semibold tracking-wide">GAS</span>
        </button>
      </div>
    </div>
  );
};
