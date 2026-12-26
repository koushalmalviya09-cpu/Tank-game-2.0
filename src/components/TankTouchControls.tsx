import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Crosshair, Flame, RotateCcw, RotateCw, Wrench } from 'lucide-react';
import type { CameraMode } from '../ironjaw/types';

interface TankTouchControlsProps {
  visible: boolean;
  cameraMode: CameraMode;
  reloadProgress: number;
  boostEnergy: number;
  repairCharge: number;
  hp: number;
  maxHp: number;
  onDrive: (x: number, y: number) => void;
  onAimDelta: (dx: number, dy: number) => void;
  onAimStick: (x: number, y: number, active: boolean) => void;
  onFireChange: (firing: boolean) => void;
  onBoostChange: (boosting: boolean) => void;
  onRepair: () => void;
}

const STICK_RADIUS = 46;

export const TankTouchControls: React.FC<TankTouchControlsProps> = ({
  visible,
  cameraMode,
  reloadProgress,
  boostEnergy,
  repairCharge,
  hp,
  maxHp,
  onDrive,
  onAimDelta,
  onAimStick,
  onFireChange,
  onBoostChange,
  onRepair,
}) => {
  const stickZoneRef = useRef<HTMLDivElement | null>(null);
  const stickPointerId = useRef<number | null>(null);
  const stickOrigin = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const aimPointerId = useRef<number | null>(null);
  const aimOrigin = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const aimLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const firePointerId = useRef<number | null>(null);
  const fireLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const boostPointerId = useRef<number | null>(null);

  const [stickUi, setStickUi] = useState<{ active: boolean; ox: number; oy: number; dx: number; dy: number }>({
    active: false,
    ox: 0,
    oy: 0,
    dx: 0,
    dy: 0,
  });
  const [aimStickUi, setAimStickUi] = useState<{ active: boolean; ox: number; oy: number; dx: number; dy: number }>({
    active: false,
    ox: 0,
    oy: 0,
    dx: 0,
    dy: 0,
  });
  const [firingUi, setFiringUi] = useState(false);
  const [boostUi, setBoostUi] = useState(false);

  // Keep latest callbacks in a ref so HUD re-renders (every 85ms) NEVER trigger cleanup/releaseAll!
  const cbRef = useRef({ onDrive, onAimDelta, onAimStick, onFireChange, onBoostChange, onRepair });
  cbRef.current = { onDrive, onAimDelta, onAimStick, onFireChange, onBoostChange, onRepair };

  const releaseStick = useCallback(() => {
    stickPointerId.current = null;
    setStickUi({ active: false, ox: 0, oy: 0, dx: 0, dy: 0 });
    cbRef.current.onDrive(0, 0);
  }, []);

  const releaseAim = useCallback(() => {
    aimPointerId.current = null;
    setAimStickUi({ active: false, ox: 0, oy: 0, dx: 0, dy: 0 });
    cbRef.current.onAimStick(0, 0, false);
  }, []);

  const releaseAll = useCallback(() => {
    releaseStick();
    releaseAim();
    firePointerId.current = null;
    boostPointerId.current = null;
    setFiringUi(false);
    setBoostUi(false);
    cbRef.current.onFireChange(false);
    cbRef.current.onBoostChange(false);
  }, [releaseStick, releaseAim]);

  // Guaranteed reset ONLY when visibility changes, window blurs, tab hides, or unmounts
  useEffect(() => {
    if (!visible) {
      releaseAll();
      return;
    }
    const onGlobalPointerEnd = (e: PointerEvent) => {
      if (stickPointerId.current === e.pointerId) releaseStick();
      if (aimPointerId.current === e.pointerId) releaseAim();
      if (firePointerId.current === e.pointerId) {
        firePointerId.current = null;
        setFiringUi(false);
        cbRef.current.onFireChange(false);
      }
      if (boostPointerId.current === e.pointerId) {
        boostPointerId.current = null;
        setBoostUi(false);
        cbRef.current.onBoostChange(false);
      }
    };
    const onVisibility = () => {
      if (document.hidden) releaseAll();
    };
    window.addEventListener('pointerup', onGlobalPointerEnd);
    window.addEventListener('pointercancel', onGlobalPointerEnd);
    window.addEventListener('blur', releaseAll);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pointerup', onGlobalPointerEnd);
      window.removeEventListener('pointercancel', onGlobalPointerEnd);
      window.removeEventListener('blur', releaseAll);
      document.removeEventListener('visibilitychange', onVisibility);
      releaseAll();
    };
  }, [visible, releaseAll, releaseStick, releaseAim]);

  if (!visible) return null;

  const isTwinStick = cameraMode === 'tactical' || cameraMode === 'overhead';

  const safeCapture = (el: HTMLElement, id: number) => {
    try {
      el.setPointerCapture(id);
    } catch {
      // Android WebViews sometimes reject synthetic captures; global window listeners still handle release
    }
  };

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    // Always replace a stale pointer if one somehow lingered
    stickPointerId.current = e.pointerId;
    safeCapture(e.currentTarget, e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const ox = e.clientX - rect.left;
    const oy = e.clientY - rect.top;
    stickOrigin.current = { x: ox, y: oy };
    setStickUi({ active: true, ox, oy, dx: 0, dy: 0 });
    onDrive(0, 0);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== e.pointerId) return;
    const zone = stickZoneRef.current;
    if (!zone) return;
    const rect = zone.getBoundingClientRect();
    const rawDx = e.clientX - rect.left - stickOrigin.current.x;
    const rawDy = e.clientY - rect.top - stickOrigin.current.y;
    const dist = Math.hypot(rawDx, rawDy);
    const scale = dist > STICK_RADIUS ? STICK_RADIUS / dist : 1;
    const dx = rawDx * scale;
    const dy = rawDy * scale;
    setStickUi((prev) => ({ ...prev, dx, dy }));
    const nx = dx / STICK_RADIUS;
    const ny = -dy / STICK_RADIUS;
    const dead = 0.08;
    onDrive(Math.abs(nx) < dead ? 0 : nx, Math.abs(ny) < dead ? 0 : ny);
  };

  const handleStickEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current === e.pointerId) {
      releaseStick();
    }
  };

  const handleAimDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    aimPointerId.current = e.pointerId;
    safeCapture(e.currentTarget, e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    aimOrigin.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    aimLast.current = { x: e.clientX, y: e.clientY };
    if (isTwinStick) {
      setAimStickUi({ active: true, ox: aimOrigin.current.x, oy: aimOrigin.current.y, dx: 0, dy: 0 });
    }
  };

  const handleAimMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (aimPointerId.current !== e.pointerId) return;
    if (isTwinStick) {
      const rect = e.currentTarget.getBoundingClientRect();
      const rawDx = e.clientX - rect.left - aimOrigin.current.x;
      const rawDy = e.clientY - rect.top - aimOrigin.current.y;
      const dist = Math.hypot(rawDx, rawDy);
      const scale = dist > STICK_RADIUS ? STICK_RADIUS / dist : 1;
      const dx = rawDx * scale;
      const dy = rawDy * scale;
      setAimStickUi((prev) => ({ ...prev, dx, dy }));
      if (dist > 10) {
        onAimStick(dx / dist, -dy / dist, true);
      }
      return;
    }
    const dx = Math.max(-60, Math.min(60, e.clientX - aimLast.current.x));
    const dy = Math.max(-40, Math.min(40, e.clientY - aimLast.current.y));
    aimLast.current = { x: e.clientX, y: e.clientY };
    onAimDelta(dx, dy);
  };

  const handleAimEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (aimPointerId.current === e.pointerId) {
      releaseAim();
    }
  };

  // Allow aiming/rotating camera smoothly WHILE holding down Fire button!
  const handleFireDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    safeCapture(e.currentTarget, e.pointerId);
    firePointerId.current = e.pointerId;
    fireLast.current = { x: e.clientX, y: e.clientY };
    setFiringUi(true);
    onFireChange(true);
  };

  const handleFireMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (firePointerId.current !== e.pointerId) return;
    const dx = Math.max(-60, Math.min(60, e.clientX - fireLast.current.x));
    const dy = Math.max(-40, Math.min(40, e.clientY - fireLast.current.y));
    fireLast.current = { x: e.clientX, y: e.clientY };
    onAimDelta(dx, dy);
  };

  const handleFireEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (firePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    firePointerId.current = null;
    setFiringUi(false);
    onFireChange(false);
  };

  const handleBoostDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    safeCapture(e.currentTarget, e.pointerId);
    boostPointerId.current = e.pointerId;
    setBoostUi(true);
    onBoostChange(true);
  };

  const handleBoostEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (boostPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    boostPointerId.current = null;
    setBoostUi(false);
    onBoostChange(false);
  };

  const canRepair = repairCharge >= 0.999 && hp < maxHp;
  const reloadReady = reloadProgress >= 0.99;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none touch-none">
      {/* Left thumb zone: camera-relative drive joystick (never sticks!) */}
      <div
        ref={stickZoneRef}
        className="pointer-events-auto absolute left-0 bottom-0 w-[44%] h-[64%] touch-none"
        onPointerDown={handleStickDown}
        onPointerMove={handleStickMove}
        onPointerUp={handleStickEnd}
        onPointerCancel={handleStickEnd}
        onLostPointerCapture={handleStickEnd}
      >
        {!stickUi.active && (
          <div className="absolute left-7 bottom-7 w-24 h-24 rounded-full border-2 border-[#f3efe6]/30 bg-[#14181a]/38 flex items-center justify-center pointer-events-none">
            <div className="w-10 h-10 rounded-full border border-[#f59e0b]/60 bg-[#f59e0b]/22" />
          </div>
        )}
        {stickUi.active && (
          <div
            className="absolute w-28 h-28 -ml-14 -mt-14 rounded-full border-2 border-[#f59e0b]/80 bg-[#14181a]/50 pointer-events-none"
            style={{ left: stickUi.ox, top: stickUi.oy }}
          >
            <div
              className="absolute left-1/2 top-1/2 w-12 h-12 -ml-6 -mt-6 rounded-full bg-[#f59e0b]/90 border-2 border-[#fef3c7]/85 shadow-lg"
              style={{ transform: `translate(${stickUi.dx}px, ${stickUi.dy}px)` }}
            />
          </div>
        )}
      </div>

      {/* Right thumb zone: swipe to rotate camera (Chase) or twin-stick turret aim (3/4 & Top) */}
      <div
        className="pointer-events-auto absolute right-0 top-14 bottom-0 w-[56%] touch-none"
        onPointerDown={handleAimDown}
        onPointerMove={handleAimMove}
        onPointerUp={handleAimEnd}
        onPointerCancel={handleAimEnd}
        onLostPointerCapture={handleAimEnd}
      >
        {isTwinStick && aimStickUi.active && (
          <div
            className="absolute w-24 h-24 -ml-12 -mt-12 rounded-full border-2 border-[#fbbf24]/75 bg-[#14181a]/45 pointer-events-none"
            style={{ left: aimStickUi.ox, top: aimStickUi.oy }}
          >
            <div
              className="absolute left-1/2 top-1/2 w-10 h-10 -ml-5 -mt-5 rounded-full bg-[#ef4444]/88 border-2 border-[#fee2e2]/85 shadow-lg"
              style={{ transform: `translate(${aimStickUi.dx}px, ${aimStickUi.dy}px)` }}
            />
          </div>
        )}
      </div>

      {/* Quick camera-rotate buttons for 3/4 Cam & Top views on touch */}
      {isTwinStick && (
        <div className="pointer-events-auto absolute right-4 top-16 flex gap-2">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onAimDelta(-55, 0);
            }}
            aria-label="Rotate camera left"
            className="p-2.5 rounded-full bg-[#14181a]/78 border border-[#e7e2d5]/25 text-[#f7f3ea]"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onAimDelta(55, 0);
            }}
            aria-label="Rotate camera right"
            className="p-2.5 rounded-full bg-[#14181a]/78 border border-[#e7e2d5]/25 text-[#f7f3ea]"
          >
            <RotateCw className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Right-bottom action buttons */}
      <div className="absolute right-5 bottom-5 flex items-end gap-3">
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onRepair();
            }}
            aria-label="Field repair"
            className={`pointer-events-auto relative w-13 h-13 rounded-full border-2 flex items-center justify-center transition-colors touch-none ${
              canRepair
                ? 'bg-[#1f3b28]/92 border-[#4ade80] text-[#dcfce7]'
                : 'bg-[#14181a]/62 border-white/20 text-white/45'
            }`}
          >
            <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 44 44">
              <circle
                cx="22"
                cy="22"
                r="19"
                fill="none"
                stroke={canRepair ? '#4ade80' : '#94a3b8'}
                strokeWidth="2.5"
                strokeDasharray={`${Math.round(repairCharge * 119.4)} 120`}
              />
            </svg>
            <Wrench className="w-5 h-5" />
          </button>

          <button
            type="button"
            onPointerDown={handleBoostDown}
            onPointerUp={handleBoostEnd}
            onPointerCancel={handleBoostEnd}
            onLostPointerCapture={handleBoostEnd}
            aria-label="Engine boost"
            className={`pointer-events-auto relative w-14 h-14 rounded-full border-2 flex items-center justify-center transition-transform touch-none ${
              boostUi
                ? 'scale-95 bg-[#0284c7] border-[#bae6fd] text-white'
                : boostEnergy > 0.15
                  ? 'bg-[#0f293a]/88 border-[#38bdf8]/80 text-[#e0f2fe]'
                  : 'bg-[#14181a]/62 border-white/20 text-white/40'
            }`}
          >
            <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 44 44">
              <circle
                cx="22"
                cy="22"
                r="19"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2.8"
                strokeDasharray={`${Math.round(boostEnergy * 119.4)} 120`}
              />
            </svg>
            <Flame className="w-5 h-5" />
          </button>
        </div>

        <button
          type="button"
          onPointerDown={handleFireDown}
          onPointerMove={handleFireMove}
          onPointerUp={handleFireEnd}
          onPointerCancel={handleFireEnd}
          onLostPointerCapture={handleFireEnd}
          aria-label="Fire cannon"
          className={`pointer-events-auto relative w-20 h-20 rounded-full border-[3px] flex flex-col items-center justify-center shadow-xl transition-transform touch-none ${
            firingUi
              ? 'scale-95 bg-[#d97706] border-[#fef3c7] text-[#14181a]'
              : reloadReady
                ? 'bg-[#b45309]/92 border-[#fbbf24] text-[#fffbeb]'
                : 'bg-[#1c2023]/78 border-[#f59e0b]/45 text-[#fde68a]/80'
          }`}
        >
          <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 64 64">
            <circle
              cx="32"
              cy="32"
              r="28.5"
              fill="none"
              stroke={reloadReady ? '#fef3c7' : '#f59e0b'}
              strokeWidth="3.2"
              strokeDasharray={`${Math.round(reloadProgress * 179)} 180`}
            />
          </svg>
          <Crosshair className="w-7 h-7" />
          <span className="mt-0.5 text-[10px] font-black uppercase tracking-widest">Fire</span>
        </button>
      </div>
    </div>
  );
};
