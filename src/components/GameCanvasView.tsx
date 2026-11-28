import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  Gamepad2,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Star,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {soundEngine} from '../audio/soundEngine';
import {getLevelById, TUTORIAL_LEVEL} from '../data/levels';
import {VEHICLE_SPECS} from '../data/vehicles';
import {
  ControlInput,
  createInitialCarState,
  evaluateParking,
  RuntimeMovingObstacle,
  stepCarPhysics,
  updateMovingObstacles,
} from '../game/physics';
import {RainDrop, renderGameFrame, SkidMark} from '../game/renderer';
import {
  CarState,
  GameMode,
  LevelDefinition,
  MultiplayerPlayer,
  MultiplayerRoomInfo,
  PlayerProfile,
  StaticObstacle,
} from '../types/game';
import {calculateLevelResult} from '../utils/storage';
import {ShareScoreData} from '../utils/shareScore';
import {AvatarBadge} from './AvatarBadge';
import {TouchControls} from './TouchControls';

interface GameCanvasViewProps {
  mode: GameMode;
  levelId: number;
  profile: PlayerProfile;
  multiplayerRoom: MultiplayerRoomInfo | null;
  opponentsStateRef: React.MutableRefObject<Map<string, MultiplayerPlayer>>;
  onSendMultiplayerState: (payload: {
    x: number;
    y: number;
    angle: number;
    steerAngle: number;
    speed: number;
    braking: boolean;
    reversing: boolean;
    progressPct: number;
    collisions: number;
  }) => void;
  onSendMultiplayerParked: (payload: {
    timeSec: number;
    precisionPct: number;
    collisions: number;
  }) => void;
  onLevelComplete: (result: {
    levelId: number;
    score: number;
    stars: number;
    timeSec: number;
    precisionPct: number;
    collisions: number;
  }) => void;
  onTutorialComplete: () => void;
  onExitToMenu: () => void;
  onNextLevel: (nextId: number) => void;
  onOpenShare: (data: ShareScoreData) => void;
  onToggleSound: () => void;
  onChangeTouchStyle: (style: 'wheel' | 'buttons') => void;
}

const TUTORIAL_STEPS = [
  {
    id: 1,
    title: 'Langkah 1/4: Gas & Laju Maju',
    desc: 'Tahan tombol Panah Atas (↑) atau Pedal GAS di kanan bawah untuk melaju ke titik biru.',
    target: {x: 420, y: 520, label: 'Titik Cek 1'},
  },
  {
    id: 2,
    title: 'Langkah 2/4: Kemudi & Radius Belok',
    desc: 'Putar Setir atau tahan Panah Kiri/Kanan (←/→) sambil melaju menuju titik belok.',
    target: {x: 650, y: 380, label: 'Titik Cek 2'},
  },
  {
    id: 3,
    title: 'Langkah 3/4: Rem & Gigi Mundur',
    desc: 'Tekan Panah Bawah (↓) atau Pedal MUNDUR untuk memperlambat dan bergerak mundur.',
    target: null,
  },
  {
    id: 4,
    title: 'Langkah 4/4: Parkir Presisi',
    desc: 'Masuk ke slot kuning P1, luruskan mobil hingga slot menyala hijau, lalu berhenti sejenak.',
    target: null,
  },
];

export const GameCanvasView: React.FC<GameCanvasViewProps> = ({
  mode,
  levelId,
  profile,
  multiplayerRoom,
  opponentsStateRef,
  onSendMultiplayerState,
  onSendMultiplayerParked,
  onLevelComplete,
  onTutorialComplete,
  onExitToMenu,
  onNextLevel,
  onOpenShare,
  onToggleSound,
  onChangeTouchStyle,
}) => {
  const isTutorial = mode === 'TUTORIAL';
  const isMultiplayer =
    mode === 'MULTIPLAYER_PLAYING' || mode === 'MULTIPLAYER_RESULTS';

  const level: LevelDefinition = isTutorial ? TUTORIAL_LEVEL : getLevelById(levelId);
  const carSpec = VEHICLE_SPECS[profile.vehicle.classId];

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [paused, setPaused] = useState(false);
  const [overviewCam, setOverviewCam] = useState(false);
  const [showTouch, setShowTouch] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 900;
  });

  // HUD telemetry state (updated at ~15Hz to keep React ultra-fast)
  const [hud, setHud] = useState({
    elapsedSec: 0,
    speedKmh: 0,
    gear: 'P' as 'P' | 'D' | 'R',
    collisions: 0,
    maxCollisions: level.maxCollisions,
    isInsideBay: false,
    precisionPct: 0,
    parkedHoldPct: 0,
    nearestDist: 999,
  });

  const [tutorialStepIdx, setTutorialStepIdx] = useState(0);
  const tutorialStepRef = useRef(0);
  const reverseAccumRef = useRef(0);

  const [endResult, setEndResult] = useState<{
    status: 'won' | 'lost';
    score: number;
    stars: number;
    timeSec: number;
    precisionPct: number;
    collisions: number;
  } | null>(null);

  // Mutable simulation refs
  const carRef = useRef<CarState>(createInitialCarState(level));
  const staticObsRef = useRef<StaticObstacle[]>(level.staticObstacles.map((o) => ({...o})));
  const movingObsRef = useRef<RuntimeMovingObstacle[]>([]);
  const skidMarksRef = useRef<SkidMark[]>([]);
  const rainDropsRef = useRef<RainDrop[]>([]);
  const cameraRef = useRef({x: level.spawn.x, y: level.spawn.y, zoom: 1});
  const elapsedRef = useRef(0);
  const endTriggeredRef = useRef(false);
  const lastNetSendRef = useRef(0);

  // Input refs
  const keysRef = useRef<Set<string>>(new Set());
  const touchInputRef = useRef<ControlInput>({
    throttle: 0,
    brakeReverse: 0,
    steerTarget: 0,
    handbrake: false,
  });
  const keySteerSmoothRef = useRef(0);
  const prevGearRef = useRef<'P' | 'D' | 'R'>('P');

  const resetRun = useCallback(() => {
    const startCar = createInitialCarState(level);
    // Offset spawn slightly per multiplayer slot so cars start side-by-side
    if (isMultiplayer && multiplayerRoom) {
      const me = multiplayerRoom.players.find((p) => p.id === profile.playerId);
      const slot = me?.slotIndex ?? 0;
      const perpAngle = level.spawn.angle + Math.PI / 2;
      const offset = (slot - 1.5) * 52;
      startCar.x += Math.cos(perpAngle) * offset * 0.45;
      startCar.y += Math.sin(perpAngle) * offset * 0.45;
    }

    carRef.current = startCar;
    staticObsRef.current = level.staticObstacles.map((o) => ({...o}));
    movingObsRef.current = updateMovingObstacles(level.movingObstacles, 0);
    skidMarksRef.current = [];
    elapsedRef.current = 0;
    endTriggeredRef.current = false;
    tutorialStepRef.current = 0;
    reverseAccumRef.current = 0;
    setTutorialStepIdx(0);
    setPaused(false);
    setEndResult(null);
    setHud({
      elapsedSec: 0,
      speedKmh: 0,
      gear: 'P',
      collisions: 0,
      maxCollisions: level.maxCollisions,
      isInsideBay: false,
      precisionPct: 0,
      parkedHoldPct: 0,
      nearestDist: 999,
    });
    cameraRef.current = {x: startCar.x, y: startCar.y, zoom: 1};
  }, [level, isMultiplayer, multiplayerRoom, profile.playerId]);

  useEffect(() => {
    resetRun();
  }, [resetRun, levelId, mode]);

  // Sound lifecycle
  useEffect(() => {
    soundEngine.setEnabled(profile.soundEnabled);
    if (profile.soundEnabled) {
      soundEngine.startEngine();
      if (level.environment === 'night_rain') soundEngine.startRain();
      else soundEngine.stopRain();
    }
    return () => {
      soundEngine.stopContinuous();
    };
  }, [profile.soundEnabled, level.environment]);

  // Initialize rain particles on night_rain
  useEffect(() => {
    if (level.environment === 'night_rain') {
      rainDropsRef.current = Array.from({length: 95}, () => ({
        x: Math.random() * 1400,
        y: Math.random() * 900,
        len: 14 + Math.random() * 16,
        speed: 480 + Math.random() * 240,
      }));
    } else {
      rainDropsRef.current = [];
    }
  }, [level.environment]);

  // Keyboard Listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      soundEngine.unlock();
      keysRef.current.add(e.key.toLowerCase());

      if (e.key === 'Escape' && !isMultiplayer && !endTriggeredRef.current) {
        setPaused((p) => !p);
      } else if (e.key.toLowerCase() === 'r' && !isMultiplayer) {
        resetRun();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [isMultiplayer, resetRun]);

  // Main 60fps Game Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let hudTimer = 0;

    const tick = (now: number) => {
      const rawDt = (now - lastTs) / 1000;
      lastTs = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        if (canvas.width !== Math.floor(rect.width * dpr) || canvas.height !== Math.floor(rect.height * dpr)) {
          canvas.width = Math.floor(rect.width * dpr);
          canvas.height = Math.floor(rect.height * dpr);
        }

        const isFrozen = paused || endTriggeredRef.current || mode === 'MULTIPLAYER_RESULTS';

        if (!isFrozen) {
          elapsedRef.current += dt;
          movingObsRef.current = updateMovingObstacles(level.movingObstacles, elapsedRef.current);

          // Combine keyboard & touch inputs
          const keys = keysRef.current;
          const kThrottle = keys.has('arrowup') || keys.has('w') ? 1 : 0;
          const kBrakeRev = keys.has('arrowdown') || keys.has('s') ? 1 : 0;
          const kLeft = keys.has('arrowleft') || keys.has('a') ? -1 : 0;
          const kRight = keys.has('arrowright') || keys.has('d') ? 1 : 0;
          const kHandbrake = keys.has(' ');

          const targetKeySteer = kLeft + kRight;
          keySteerSmoothRef.current += (targetKeySteer - keySteerSmoothRef.current) * Math.min(1, dt * 10);

          const steerTarget =
            Math.abs(touchInputRef.current.steerTarget) > 0.04
              ? touchInputRef.current.steerTarget
              : keySteerSmoothRef.current;

          const input: ControlInput = {
            throttle: Math.max(kThrottle, touchInputRef.current.throttle),
            brakeReverse: Math.max(kBrakeRev, touchInputRef.current.brakeReverse),
            steerTarget: Math.max(-1, Math.min(1, steerTarget)),
            handbrake: kHandbrake || touchInputRef.current.handbrake,
          };

          const prevCar = carRef.current;
          const stepRes = stepCarPhysics(
            prevCar,
            carSpec,
            input,
            staticObsRef.current,
            movingObsRef.current,
            dt
          );
          const nextCar = stepRes.car;

          // Remove knocked cones softly with scatter
          if (stepRes.knockedConeIds.length > 0) {
            staticObsRef.current = staticObsRef.current.filter(
              (o) => !stepRes.knockedConeIds.includes(o.id)
            );
          }

          // Sound FX
          if (stepRes.collided) soundEngine.playCollision(false);
          else if (stepRes.collidedSoft) soundEngine.playCollision(true);

          if (nextCar.gear !== prevGearRef.current) {
            soundEngine.playGearShift();
            prevGearRef.current = nextCar.gear;
          }

          soundEngine.updateEngine(
            Math.abs(nextCar.speed),
            carSpec.maxForwardSpeed,
            input.throttle > 0.1 || input.brakeReverse > 0.1
          );
          soundEngine.updateParkingSensor(nextCar.nearestObstacleDist, Math.abs(nextCar.speed));
          if (stepRes.tireSkid > 0.25) {
            soundEngine.playTireScreech(stepRes.tireSkid);
            const rearX = nextCar.x - Math.cos(nextCar.angle) * (carSpec.length * 0.32);
            const rearY = nextCar.y - Math.sin(nextCar.angle) * (carSpec.length * 0.32);
            const prevRearX = prevCar.x - Math.cos(prevCar.angle) * (carSpec.length * 0.32);
            const prevRearY = prevCar.y - Math.sin(prevCar.angle) * (carSpec.length * 0.32);
            skidMarksRef.current.push({
              x1: prevRearX,
              y1: prevRearY,
              x2: rearX,
              y2: rearY,
              alpha: 0.35 * stepRes.tireSkid,
            });
            if (skidMarksRef.current.length > 140) skidMarksRef.current.shift();
          }

          // Evaluate Parking Bay
          const parkEval = evaluateParking(nextCar, carSpec, level.bay);
          nextCar.isInsideBay = parkEval.isInside;
          nextCar.angleErrorDeg = parkEval.angleErrorDeg;
          nextCar.precisionPct = parkEval.precisionPct;

          if (parkEval.isInside && Math.abs(nextCar.speed) < 12) {
            nextCar.parkedHoldSec += dt;
          } else {
            nextCar.parkedHoldSec = Math.max(0, nextCar.parkedHoldSec - dt * 2);
          }

          carRef.current = nextCar;

          // Interactive Tutorial Step Progression
          if (isTutorial) {
            const stepIdx = tutorialStepRef.current;
            if (stepIdx === 0) {
              if (Math.hypot(nextCar.x - 420, nextCar.y - 520) < 62) {
                tutorialStepRef.current = 1;
                setTutorialStepIdx(1);
                soundEngine.playTick(true);
              }
            } else if (stepIdx === 1) {
              if (Math.hypot(nextCar.x - 650, nextCar.y - 380) < 65) {
                tutorialStepRef.current = 2;
                setTutorialStepIdx(2);
                soundEngine.playTick(true);
              }
            } else if (stepIdx === 2) {
              if (nextCar.speed < -20) {
                reverseAccumRef.current += dt;
                if (reverseAccumRef.current > 0.75) {
                  tutorialStepRef.current = 3;
                  setTutorialStepIdx(3);
                  soundEngine.playTick(true);
                }
              }
            }
          }

          // Rain particle update
          if (rainDropsRef.current.length > 0) {
            for (const r of rainDropsRef.current) {
              r.x -= r.speed * 0.25 * dt;
              r.y += r.speed * dt;
              if (r.y > rect.height + 20 || r.x < -20) {
                r.x = Math.random() * (rect.width + 200);
                r.y = -20;
              }
            }
          }

          // Multiplayer Network Sync (~25Hz)
          if (isMultiplayer && now - lastNetSendRef.current > 40) {
            lastNetSendRef.current = now;
            const totalDist = Math.max(1, Math.hypot(level.spawn.x - level.bay.x, level.spawn.y - level.bay.y));
            const curDist = Math.hypot(nextCar.x - level.bay.x, nextCar.y - level.bay.y);
            const progressPct = Math.round(Math.max(0, Math.min(99, (1 - curDist / totalDist) * 100)));

            onSendMultiplayerState({
              x: nextCar.x,
              y: nextCar.y,
              angle: nextCar.angle,
              steerAngle: nextCar.steerAngle,
              speed: nextCar.speed,
              braking: nextCar.braking,
              reversing: nextCar.reversing,
              progressPct: nextCar.isInsideBay ? 98 : progressPct,
              collisions: nextCar.collisions,
            });
          }

          // Check Win / Loss Conditions
          if (nextCar.parkedHoldSec >= 0.85) {
            endTriggeredRef.current = true;
            const timeSec = Number(elapsedRef.current.toFixed(1));

            if (isTutorial) {
              soundEngine.playVictory(3);
              setEndResult({
                status: 'won',
                score: 2500,
                stars: 3,
                timeSec,
                precisionPct: nextCar.precisionPct,
                collisions: nextCar.collisions,
              });
              onTutorialComplete();
            } else if (isMultiplayer) {
              soundEngine.playVictory(3);
              onSendMultiplayerParked({
                timeSec,
                precisionPct: nextCar.precisionPct,
                collisions: nextCar.collisions,
              });
              setEndResult({
                status: 'won',
                score: 2500,
                stars: 3,
                timeSec,
                precisionPct: nextCar.precisionPct,
                collisions: nextCar.collisions,
              });
            } else {
              const res = calculateLevelResult(
                timeSec,
                level.parTimeSec,
                nextCar.collisions,
                nextCar.precisionPct
              );
              soundEngine.playVictory(res.stars);
              setEndResult({
                status: 'won',
                score: res.score,
                stars: res.stars,
                timeSec,
                precisionPct: nextCar.precisionPct,
                collisions: nextCar.collisions,
              });
              onLevelComplete({
                levelId: level.id,
                score: res.score,
                stars: res.stars,
                timeSec,
                precisionPct: nextCar.precisionPct,
                collisions: nextCar.collisions,
              });
            }
          } else if (!isMultiplayer && !isTutorial && nextCar.collisions >= level.maxCollisions) {
            endTriggeredRef.current = true;
            soundEngine.playGameOver();
            setEndResult({
              status: 'lost',
              score: 0,
              stars: 0,
              timeSec: Number(elapsedRef.current.toFixed(1)),
              precisionPct: nextCar.precisionPct,
              collisions: nextCar.collisions,
            });
          }
        }

        // Smooth Camera Follow or Overview Zoom
        const fitZoom = Math.min(rect.width / level.worldWidth, rect.height / level.worldHeight) * 0.92;
        const followZoom = rect.width < 640 ? 0.72 : 0.94;
        const targetZoom = overviewCam ? fitZoom : Math.max(fitZoom, followZoom);
        const targetCamX = overviewCam ? level.worldWidth / 2 : carRef.current.x;
        const targetCamY = overviewCam ? level.worldHeight / 2 : carRef.current.y;

        cameraRef.current.x += (targetCamX - cameraRef.current.x) * Math.min(1, dt * 6);
        cameraRef.current.y += (targetCamY - cameraRef.current.y) * Math.min(1, dt * 6);
        cameraRef.current.zoom += (targetZoom - cameraRef.current.zoom) * Math.min(1, dt * 6);

        // Interpolate multiplayer opponents for butter-smooth rendering
        const opponentsList: MultiplayerPlayer[] = [];
        if (isMultiplayer) {
          for (const opp of opponentsStateRef.current.values()) {
            if (opp.id === profile.playerId) continue;
            opponentsList.push(opp);
          }
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          const activeTutMarker = isTutorial ? TUTORIAL_STEPS[tutorialStepRef.current]?.target ?? null : null;
          renderGameFrame({
            ctx,
            width: rect.width,
            height: rect.height,
            dpr,
            level,
            car: carRef.current,
            carSpec,
            carConfig: profile.vehicle,
            staticObstacles: staticObsRef.current,
            movingObstacles: movingObsRef.current,
            skidMarks: skidMarksRef.current,
            rainDrops: rainDropsRef.current,
            camera: cameraRef.current,
            elapsedSec: elapsedRef.current,
            opponents: opponentsList,
            tutorialMarker: activeTutMarker,
          });
        }

        // Update React HUD at ~15Hz
        hudTimer += dt;
        if (hudTimer >= 0.066) {
          hudTimer = 0;
          const c = carRef.current;
          setHud({
            elapsedSec: elapsedRef.current,
            speedKmh: Math.round(Math.abs(c.speed) * 0.22),
            gear: c.gear,
            collisions: c.collisions,
            maxCollisions: level.maxCollisions,
            isInsideBay: c.isInsideBay,
            precisionPct: c.precisionPct,
            parkedHoldPct: Math.min(100, Math.round((c.parkedHoldSec / 0.85) * 100)),
            nearestDist: Math.round(c.nearestObstacleDist),
          });
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    paused,
    mode,
    level,
    carSpec,
    profile.vehicle,
    profile.playerId,
    overviewCam,
    isTutorial,
    isMultiplayer,
    onSendMultiplayerState,
    onSendMultiplayerParked,
    onLevelComplete,
    onTutorialComplete,
    opponentsStateRef,
  ]);

  const activeTutorialStep = isTutorial ? TUTORIAL_STEPS[tutorialStepIdx] : null;

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#0F1419] select-none">
      {/* Main Interactive Game Canvas */}
      <canvas ref={canvasRef} className="block h-full w-full touch-none-canvas" />

      {/* Compact Single-Row Top HUD (< 12% mobile viewport height) */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
        {/* Left: Back & Level Info */}
        <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-white/10 bg-[#161D24]/90 px-2.5 py-1.5 backdrop-blur-md">
          <button
            type="button"
            onClick={() => (isMultiplayer ? onExitToMenu() : setPaused(true))}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-200 hover:bg-white/10"
            aria-label={isMultiplayer ? 'Keluar' : 'Jeda'}
          >
            {isMultiplayer ? <ArrowLeft className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          </button>
          <div className="pr-1">
            <div className="text-xs font-bold text-white leading-tight truncate max-w-[140px] sm:max-w-xs">
              {isTutorial ? 'Tutorial Interaktif' : `Lv ${level.id} · ${level.title}`}
            </div>
            <div className="text-[11px] text-slate-400">
              {carSpec.name}
            </div>
          </div>
        </div>

        {/* Center: Live Telemetry Strip */}
        <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-white/10 bg-[#161D24]/90 px-3.5 py-2 backdrop-blur-md sm:gap-5">
          <div className="text-center">
            <div className="text-[10px] font-medium text-slate-400">Waktu</div>
            <div className="font-mono-nums text-sm font-bold text-white">
              {hud.elapsedSec.toFixed(1)}d
            </div>
          </div>
          <div className="h-6 w-px bg-white/10" />
          <div className="text-center">
            <div className="text-[10px] font-medium text-slate-400">Kecepatan</div>
            <div className="font-mono-nums text-sm font-bold text-amber-400">
              {hud.speedKmh} <span className="text-[10px] font-normal text-slate-400">km/j</span>
            </div>
          </div>
          {!isTutorial && !isMultiplayer && (
            <>
              <div className="h-6 w-px bg-white/10" />
              <div className="text-center">
                <div className="text-[10px] font-medium text-slate-400">Benturan</div>
                <div
                  className={`font-mono-nums text-sm font-bold ${
                    hud.collisions >= hud.maxCollisions - 1 ? 'text-red-400' : 'text-slate-100'
                  }`}
                >
                  {hud.collisions}/{hud.maxCollisions}
                </div>
              </div>
            </>
          )}
          {hud.nearestDist < 55 && (
            <>
              <div className="hidden h-6 w-px bg-white/10 sm:block" />
              <div className="hidden text-center sm:block">
                <div className="text-[10px] font-medium text-slate-400">Sensor PDC</div>
                <div
                  className={`font-mono-nums text-xs font-bold ${
                    hud.nearestDist < 18 ? 'text-red-400' : 'text-amber-400'
                  }`}
                >
                  {hud.nearestDist < 18 ? 'AWAS!' : `${hud.nearestDist} cm`}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right: Quick Action Toggles */}
        <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-white/10 bg-[#161D24]/90 p-1 backdrop-blur-md">
          <button
            type="button"
            onClick={() => setOverviewCam((v) => !v)}
            title="Pantau seluruh arena"
            className={`flex h-9 w-9 items-center justify-center rounded-lg transition ${
              overviewCam ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-white/10'
            }`}
            aria-label="Kamera Luas"
          >
            <Eye className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowTouch((v) => !v)}
            title="Tampilkan / sembunyikan kontrol sentuh"
            className={`flex h-9 w-9 items-center justify-center rounded-lg transition ${
              showTouch ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-white/10'
            }`}
            aria-label="Kontrol Sentuh"
          >
            <Gamepad2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            title="Suara"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10"
            aria-label="Suara"
          >
            {profile.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-slate-500" />}
          </button>
          {!isMultiplayer && (
            <button
              type="button"
              onClick={resetRun}
              title="Ulangi Level (R)"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10"
              aria-label="Ulangi"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Live Parking Lock Banner */}
      {hud.isInsideBay && !endResult && (
        <div className="pointer-events-none fixed left-1/2 top-16 z-30 -translate-x-1/2">
          <div className="flex items-center gap-3 rounded-xl border border-emerald-500/40 bg-emerald-950/90 px-4 py-2 text-xs font-semibold text-emerald-200 shadow-lg backdrop-blur-md">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span>Posisi Masuk Slot · Presisi {hud.precisionPct}%</span>
            <span className="font-mono-nums text-emerald-400">{hud.parkedHoldPct}%</span>
          </div>
        </div>
      )}

      {/* Interactive Tutorial Step Banner */}
      {isTutorial && activeTutorialStep && !endResult && (
        <div className="pointer-events-none fixed left-1/2 top-16 z-20 w-[92%] max-w-md -translate-x-1/2">
          <div className="rounded-xl border border-sky-400/35 bg-[#161D24]/95 px-4 py-3 shadow-xl backdrop-blur-md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-sky-400">{activeTutorialStep.title}</span>
              <span className="font-mono-nums text-[11px] text-slate-400">
                {tutorialStepIdx + 1}/4
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-200">{activeTutorialStep.desc}</p>
          </div>
        </div>
      )}

      {/* Live Multiplayer Race Progress Strip */}
      {isMultiplayer && multiplayerRoom && mode === 'MULTIPLAYER_PLAYING' && (
        <div className="pointer-events-none fixed left-3 top-16 z-20 flex flex-col gap-1.5 sm:left-5">
          {multiplayerRoom.players.map((p) => {
            const liveOpp = opponentsStateRef.current.get(p.id);
            const prog = p.id === profile.playerId ? (hud.isInsideBay ? 100 : 50) : liveOpp?.progressPct ?? p.progressPct;
            return (
              <div
                key={p.id}
                className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#161D24]/85 px-2.5 py-1.5 text-xs backdrop-blur-md"
              >
                <AvatarBadge avatar={p.avatar} size={22} />
                <span className="max-w-[90px] truncate font-medium text-slate-200">{p.name}</span>
                <span className="font-mono-nums text-[11px] font-bold text-amber-400">
                  {p.finished ? `#${p.rank}` : `${prog}%`}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Desktop Keyboard Hint Bar (when Touch Controls hidden) */}
      {!showTouch && !endResult && !paused && (
        <div className="pointer-events-none fixed bottom-4 left-1/2 z-20 -translate-x-1/2">
          <div className="flex items-center gap-4 rounded-xl border border-white/10 bg-[#161D24]/85 px-4 py-2 text-xs text-slate-300 backdrop-blur-md">
            <span>
              <strong className="text-white">↑ / W</strong> Gas
            </span>
            <span>
              <strong className="text-white">↓ / S</strong> Rem & Mundur
            </span>
            <span>
              <strong className="text-white">← → / A D</strong> Kemudi
            </span>
            <span>
              <strong className="text-white">Spasi</strong> Rem Tangan
            </span>
            <span className="font-mono-nums font-bold text-amber-400">Gigi: {hud.gear}</span>
          </div>
        </div>
      )}

      {/* Multi-Touch Steering & Pedal Controls */}
      {showTouch && !endResult && !paused && (
        <TouchControls
          styleMode={profile.touchControlStyle}
          gear={hud.gear}
          onSteerChange={(v) => {
            soundEngine.unlock();
            touchInputRef.current.steerTarget = v;
          }}
          onThrottleChange={(v) => {
            soundEngine.unlock();
            touchInputRef.current.throttle = v;
          }}
          onBrakeReverseChange={(v) => {
            soundEngine.unlock();
            touchInputRef.current.brakeReverse = v;
          }}
          onHandbrakeChange={(pressed) => {
            soundEngine.unlock();
            touchInputRef.current.handbrake = pressed;
          }}
        />
      )}

      {/* Pause Modal */}
      {paused && !endResult && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#161D24] p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-white">Permainan Dijeda</h2>
            <p className="mt-1 text-xs text-slate-400">
              {isTutorial ? 'Tutorial Interaktif' : `Level ${level.id}: ${level.title}`}
            </p>

            <div className="mt-5 space-y-2.5">
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0F1419] px-3.5 py-2.5">
                <span className="text-xs font-medium text-slate-300">Gaya Kontrol Sentuh</span>
                <div className="flex rounded-lg bg-slate-800 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => onChangeTouchStyle('wheel')}
                    className={`rounded-md px-2.5 py-1 font-medium transition ${
                      profile.touchControlStyle === 'wheel' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                    }`}
                  >
                    Setir
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeTouchStyle('buttons')}
                    className={`rounded-md px-2.5 py-1 font-medium transition ${
                      profile.touchControlStyle === 'buttons' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                    }`}
                  >
                    Tombol
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPaused(false)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400"
              >
                <Play className="h-4 w-4" />
                Lanjutkan Mengemudi
              </button>
              <button
                type="button"
                onClick={resetRun}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/10"
              >
                <RotateCcw className="h-4 w-4" />
                Ulangi Dari Awal
              </button>
              <button
                type="button"
                onClick={onExitToMenu}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-transparent py-2.5 text-sm font-medium text-slate-400 hover:text-white"
              >
                Kembali ke Menu Utama
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Single-Player / Tutorial Completion / Game Over Modal */}
      {endResult && !isMultiplayer && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#161D24] p-6 shadow-2xl">
            <div className="text-center">
              <div className="text-xs font-semibold text-amber-400">
                {endResult.status === 'won'
                  ? isTutorial
                    ? 'Latihan Selesai'
                    : `Level ${level.id} Tuntas`
                  : 'Kendaraan Rusak'}
              </div>
              <h2 className="mt-1 text-2xl font-extrabold text-white">
                {endResult.status === 'won'
                  ? 'Parkir Sempurna!'
                  : 'Terlalu Banyak Benturan'}
              </h2>
            </div>

            {endResult.status === 'won' && (
              <>
                <div className="mt-4 flex justify-center gap-2">
                  {[1, 2, 3].map((s) => (
                    <Star
                      key={s}
                      className={`h-9 w-9 ${
                        s <= endResult.stars
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-700'
                      }`}
                    />
                  ))}
                </div>

                <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-[#0F1419] p-4 text-center">
                  <div>
                    <div className="text-[11px] text-slate-400">Skor</div>
                    <div className="font-mono-nums text-lg font-bold text-amber-400">
                      {endResult.score.toLocaleString('id-ID')}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Waktu</div>
                    <div className="font-mono-nums text-lg font-bold text-white">
                      {endResult.timeSec.toFixed(1)}d
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Presisi</div>
                    <div className="font-mono-nums text-lg font-bold text-emerald-400">
                      {endResult.precisionPct}%
                    </div>
                  </div>
                </div>
              </>
            )}

            {endResult.status === 'lost' && (
              <p className="mt-4 text-center text-sm text-slate-300">
                Manfaatkan radar sensor PDC dan rem tangan untuk menjaga jarak aman di celah sempit.
              </p>
            )}

            <div className="mt-6 flex flex-col gap-2.5">
              {endResult.status === 'won' && !isTutorial && level.id < 10 && (
                <button
                  type="button"
                  onClick={() => onNextLevel(level.id + 1)}
                  className="w-full rounded-xl bg-amber-500 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400"
                >
                  Lanjut ke Level {level.id + 1}
                </button>
              )}

              {endResult.status === 'won' && !isTutorial && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenShare({
                      levelId: level.id,
                      levelTitle: level.title,
                      score: endResult.score,
                      stars: endResult.stars,
                      timeSec: endResult.timeSec,
                      precisionPct: endResult.precisionPct,
                    })
                  }
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 py-2.5 text-sm font-semibold text-amber-300 hover:bg-amber-500/25"
                >
                  <Share2 className="h-4 w-4" />
                  Bagikan Skor ke Media Sosial
                </button>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={resetRun}
                  className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/10"
                >
                  <RotateCcw className="h-4 w-4" />
                  Main Lagi
                </button>
                <button
                  type="button"
                  onClick={onExitToMenu}
                  className="rounded-xl border border-white/15 bg-transparent py-2.5 text-sm font-semibold text-slate-300 hover:bg-white/5"
                >
                  Menu Utama
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Multiplayer Waiting for Others / Results Modal */}
      {isMultiplayer && (endResult || mode === 'MULTIPLAYER_RESULTS') && multiplayerRoom && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#161D24] p-6 shadow-2xl">
            <div className="flex items-center gap-3">
              <Trophy className="h-7 w-7 text-amber-400" />
              <div>
                <h2 className="text-xl font-bold text-white">
                  {mode === 'MULTIPLAYER_RESULTS'
                    ? 'Hasil Balapan Multiplayer'
                    : 'Anda Sudah Terparkir!'}
                </h2>
                <p className="text-xs text-slate-400">
                  {mode === 'MULTIPLAYER_RESULTS'
                    ? `Arena Level ${level.id}: ${level.title}`
                    : 'Menunggu pemain lain menyelesaikan parkir...'}
                </p>
              </div>
            </div>

            <div className="mt-5 divide-y divide-white/10 rounded-xl border border-white/10 bg-[#0F1419]">
              {[...multiplayerRoom.players]
                .sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))
                .map((p, idx) => (
                  <div key={p.id} className="flex items-center justify-between px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="font-mono-nums text-sm font-bold text-amber-400">
                        #{p.rank ?? idx + 1}
                      </span>
                      <AvatarBadge avatar={p.avatar} size={32} />
                      <div>
                        <div className="text-sm font-semibold text-white">{p.name}</div>
                        <div className="text-[11px] text-slate-400">
                          {p.finished
                            ? `Presisi ${p.precisionPct}% · ${p.collisions} benturan`
                            : 'Masih mengemudi...'}
                        </div>
                      </div>
                    </div>
                    <div className="font-mono-nums text-sm font-bold text-emerald-400">
                      {p.finishTimeSec !== null ? `${p.finishTimeSec.toFixed(1)}d` : `${p.progressPct}%`}
                    </div>
                  </div>
                ))}
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              {mode === 'MULTIPLAYER_RESULTS' && (
                <button
                  type="button"
                  onClick={() => {
                    const me = multiplayerRoom.players.find((p) => p.id === profile.playerId);
                    onOpenShare({
                      levelId: level.id,
                      levelTitle: level.title,
                      score: Math.max(800, 3200 - (me?.rank ?? 1) * 350),
                      stars: me?.rank === 1 ? 3 : 2,
                      timeSec: me?.finishTimeSec ?? endResult?.timeSec ?? 20,
                      precisionPct: me?.precisionPct ?? endResult?.precisionPct ?? 90,
                      isMultiplayer: true,
                      rank: me?.rank ?? 1,
                    });
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
                >
                  <Share2 className="h-4 w-4" />
                  Bagikan Hasil Balapan
                </button>
              )}
              <button
                type="button"
                onClick={onExitToMenu}
                className="w-full rounded-xl border border-white/15 bg-white/5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/10"
              >
                Kembali ke Lobi Multiplayer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
