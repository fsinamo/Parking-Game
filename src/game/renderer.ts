import {getHeadlightOption, getPaintOption, RIM_OPTIONS} from '../data/vehicles';
import {
  CarState,
  LevelDefinition,
  MultiplayerPlayer,
  StaticObstacle,
  VehicleConfig,
  VehicleSpec,
} from '../types/game';
import {RuntimeMovingObstacle} from './physics';

export interface SkidMark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  alpha: number;
}

export interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
}

export interface RenderFrameParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  dpr: number;
  level: LevelDefinition;
  car: CarState;
  carSpec: VehicleSpec;
  carConfig: VehicleConfig;
  staticObstacles: StaticObstacle[];
  movingObstacles: RuntimeMovingObstacle[];
  skidMarks: SkidMark[];
  rainDrops: RainDrop[];
  camera: {x: number; y: number; zoom: number};
  elapsedSec: number;
  opponents?: MultiplayerPlayer[];
  tutorialMarker?: {x: number; y: number; label: string} | null;
}

export function drawTopDownVehicle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  steerAngle: number,
  spec: VehicleSpec,
  config: VehicleConfig,
  options: {
    braking?: boolean;
    reversing?: boolean;
    nightMode?: boolean;
    opacity?: number;
    label?: string;
  } = {}
) {
  const paint = getPaintOption(config.paintId);
  const headlight = getHeadlightOption(config.headlightId);
  const rim = RIM_OPTIONS.find((r) => r.id === config.rimId) ?? RIM_OPTIONS[0];

  const L = spec.length;
  const W = spec.width;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (options.opacity !== undefined) ctx.globalAlpha = options.opacity;

  // Headlight beams (especially visible at dusk/night)
  const beamAlpha = options.nightMode ? 1.0 : 0.35;
  ctx.save();
  ctx.globalAlpha = (options.opacity ?? 1) * beamAlpha;
  const beamLen = options.nightMode ? 240 : 120;
  for (const side of [-1, 1]) {
    const grad = ctx.createRadialGradient(L / 2 - 2, side * (W * 0.3), 4, L / 2 + beamLen * 0.65, side * (W * 0.45), beamLen);
    grad.addColorStop(0, headlight.beamColor);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(L / 2 - 2, side * (W * 0.3));
    ctx.lineTo(L / 2 + beamLen, side * (W * 0.3) - 48);
    ctx.lineTo(L / 2 + beamLen, side * (W * 0.3) + 48);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Drop shadow on asphalt
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.roundRect(-L / 2 + 2, -W / 2 + 4, L, W, 10);
  ctx.fill();

  // 4 Wheels (front wheels visibly turn with steerAngle!)
  const wheelL = 16;
  const wheelW = 6.5;
  const axleFront = L * 0.31;
  const axleRear = -L * 0.31;
  const trackY = W * 0.47;

  const drawWheel = (wx: number, wy: number, wAngle: number) => {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(wAngle);
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(-wheelL / 2, -wheelW / 2, wheelL, wheelW, 2.5);
    ctx.fill();
    // Rim highlight on edge
    ctx.fillStyle = rim.color;
    ctx.fillRect(-wheelL / 4, wy < 0 ? -wheelW / 2 : wheelW / 2 - 1.5, wheelL / 2, 1.5);
    ctx.restore();
  };

  drawWheel(axleFront, -trackY, steerAngle);
  drawWheel(axleFront, trackY, steerAngle);
  drawWheel(axleRear, -trackY, 0);
  drawWheel(axleRear, trackY, 0);

  // Main chassis body
  const bodyGrad = ctx.createLinearGradient(-L / 2, -W / 2, L / 2, W / 2);
  bodyGrad.addColorStop(0, paint.secondary);
  bodyGrad.addColorStop(0.45, paint.primary);
  bodyGrad.addColorStop(1, paint.secondary);

  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(-L / 2, -W / 2, L, W, spec.id === 'sport' ? 12 : 9);
  ctx.fill();

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.75)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Decals / Liveries
  if (config.decalId === 'stripes') {
    ctx.fillStyle = 'rgba(255,255,255,0.86)';
    ctx.fillRect(-L / 2 + 4, -5.5, L - 8, 3.5);
    ctx.fillRect(-L / 2 + 4, 2, L - 8, 3.5);
  } else if (config.decalId === 'checker') {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(-L / 2 + 8 + i * 7, i % 2 === 0 ? -W / 2 + 2 : -W / 2 + 6, 7, 4);
      ctx.fillRect(-L / 2 + 8 + i * 7, i % 2 === 0 ? W / 2 - 6 : W / 2 - 10, 7, 4);
    }
  } else if (config.decalId === 'side_flame') {
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(L * 0.25, -W / 2 + 2);
    ctx.lineTo(-L * 0.2, -W / 2 + 6);
    ctx.lineTo(L * 0.1, -W / 2 + 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(L * 0.25, W / 2 - 2);
    ctx.lineTo(-L * 0.2, W / 2 - 6);
    ctx.lineTo(L * 0.1, W / 2 - 2);
    ctx.fill();
  }

  // Cabin / Windshield / Rear glass / Pickup bed
  if (spec.id === 'pickup') {
    // Open truck bed at rear
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(-L / 2 + 5, -W / 2 + 5, L * 0.34, W - 10, 3);
    ctx.fill();
    // Cabin glass
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(-L * 0.08, -W / 2 + 5, L * 0.38, W - 10, 5);
    ctx.fill();
    // Cabin roof
    ctx.fillStyle = paint.primary;
    ctx.beginPath();
    ctx.roundRect(-L * 0.05, -W / 2 + 7, L * 0.22, W - 14, 3);
    ctx.fill();
  } else {
    // Full glass greenhouse
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(-L * 0.34, -W * 0.38, L * 0.62, W * 0.76, 6);
    ctx.fill();

    // Windshield reflection streak
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.moveTo(L * 0.14, -W * 0.32);
    ctx.lineTo(L * 0.25, -W * 0.28);
    ctx.lineTo(L * 0.2, W * 0.28);
    ctx.lineTo(L * 0.08, W * 0.32);
    ctx.closePath();
    ctx.fill();

    // Roof panel
    ctx.fillStyle = paint.primary;
    ctx.beginPath();
    ctx.roundRect(-L * 0.22, -W * 0.31, L * 0.36, W * 0.62, 4);
    ctx.fill();

    if (config.decalId === 'valet01') {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-L * 0.04, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 9px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('01', -L * 0.04, 0.5);
    }
  }

  // Side mirrors
  ctx.fillStyle = paint.secondary;
  ctx.fillRect(L * 0.12, -W / 2 - 3.5, 6, 4);
  ctx.fillRect(L * 0.12, W / 2 - 0.5, 6, 4);

  // Headlight bulbs
  ctx.fillStyle = headlight.bulbColor;
  ctx.beginPath();
  ctx.roundRect(L / 2 - 4, -W * 0.38, 3.5, 8, 1.5);
  ctx.roundRect(L / 2 - 4, W * 0.38 - 8, 3.5, 8, 1.5);
  ctx.fill();

  // Taillights & Brake Lights
  const tailColor = options.braking ? '#FF2E2E' : '#991B1B';
  ctx.fillStyle = tailColor;
  if (options.braking) {
    ctx.shadowColor = '#EF4444';
    ctx.shadowBlur = 12;
  }
  ctx.beginPath();
  ctx.roundRect(-L / 2 + 1, -W * 0.38, 3.5, 8, 1.5);
  ctx.roundRect(-L / 2 + 1, W * 0.38 - 8, 3.5, 8, 1.5);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Reverse white indicator lights
  if (options.reversing) {
    ctx.fillStyle = '#F8FAFC';
    ctx.shadowColor = '#FFFFFF';
    ctx.shadowBlur = 8;
    ctx.fillRect(-L / 2 + 1, -W * 0.2, 3, 5);
    ctx.fillRect(-L / 2 + 1, W * 0.2 - 5, 3, 5);
    ctx.shadowBlur = 0;
  }

  ctx.restore();

  // Optional player nametag above car (in multiplayer)
  if (options.label) {
    ctx.save();
    ctx.font = '600 11px Plus Jakarta Sans, sans-serif';
    ctx.textAlign = 'center';
    const textW = ctx.measureText(options.label).width;
    ctx.fillStyle = 'rgba(15, 20, 25, 0.8)';
    ctx.beginPath();
    ctx.roundRect(x - textW / 2 - 8, y - 42, textW + 16, 20, 6);
    ctx.fill();
    ctx.fillStyle = '#F8FAFC';
    ctx.fillText(options.label, x, y - 28.5);
    ctx.restore();
  }
}

export function renderGameFrame({
  ctx,
  width,
  height,
  dpr,
  level,
  car,
  carSpec,
  carConfig,
  staticObstacles,
  movingObstacles,
  skidMarks,
  rainDrops,
  camera,
  elapsedSec,
  opponents = [],
  tutorialMarker,
}: RenderFrameParams) {
  ctx.save();
  ctx.scale(dpr, dpr);

  // Arena backdrop outside world bounds
  const bgMap = {
    day_asphalt: '#161E26',
    dusk_deck: '#121822',
    indoor_garage: '#14191E',
    night_rain: '#090D12',
  };
  ctx.fillStyle = bgMap[level.environment];
  ctx.fillRect(0, 0, width, height);

  // Apply camera transform
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  // World Asphalt Floor
  ctx.fillStyle =
    level.environment === 'night_rain'
      ? '#12171E'
      : level.environment === 'indoor_garage'
      ? '#1C242D'
      : '#1E2730';
  ctx.fillRect(0, 0, level.worldWidth, level.worldHeight);

  // Subtle asphalt concrete grid seams
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
  ctx.lineWidth = 1;
  const gridSize = 80;
  for (let gx = gridSize; gx < level.worldWidth; gx += gridSize) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, level.worldHeight);
    ctx.stroke();
  }
  for (let gy = gridSize; gy < level.worldHeight; gy += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(level.worldWidth, gy);
    ctx.stroke();
  }

  // Decorative road markings
  if (level.decorativeMarkings) {
    for (const m of level.decorativeMarkings) {
      if (m.type === 'arrow') {
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(m.angle ?? 0);
        ctx.fillStyle = 'rgba(226, 232, 240, 0.14)';
        ctx.beginPath();
        ctx.moveTo(26, 0);
        ctx.lineTo(4, -14);
        ctx.lineTo(4, -5);
        ctx.lineTo(-24, -5);
        ctx.lineTo(-24, 5);
        ctx.lineTo(4, 5);
        ctx.lineTo(4, 14);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // Tire skid marks
  for (const s of skidMarks) {
    ctx.strokeStyle = `rgba(10, 12, 16, ${s.alpha})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }

  // Target Parking Bay
  const {bay} = level;
  ctx.save();
  ctx.translate(bay.x, bay.y);
  ctx.rotate(bay.angle);

  const bayColor = car.isInsideBay ? '#10B981' : '#F59E0B';
  const pulse = 0.14 + 0.08 * Math.sin(elapsedSec * 4.5);
  ctx.fillStyle = car.isInsideBay
    ? `rgba(16, 185, 129, ${0.24 + car.parkedHoldSec * 0.22})`
    : `rgba(245, 158, 11, ${pulse})`;
  ctx.fillRect(-bay.width / 2, -bay.height / 2, bay.width, bay.height);

  // Crisp painted bay border lines
  ctx.strokeStyle = bayColor;
  ctx.lineWidth = 3.5;
  ctx.setLineDash(car.isInsideBay ? [] : [10, 6]);
  ctx.strokeRect(-bay.width / 2, -bay.height / 2, bay.width, bay.height);
  ctx.setLineDash([]);

  // Bay label & directional hint
  ctx.fillStyle = car.isInsideBay ? 'rgba(16, 185, 129, 0.9)' : 'rgba(245, 158, 11, 0.72)';
  ctx.font = 'bold 16px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(bay.label ?? 'P', 0, 0);

  if (bay.requiredDirection === 'reverse') {
    ctx.font = 'bold 10px JetBrains Mono, monospace';
    ctx.fillText('MUNDUR', 0, 18);
  }

  // Progress lock ring when holding inside bay
  if (car.isInsideBay && car.parkedHoldSec > 0.02) {
    ctx.strokeStyle = '#10B981';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, car.parkedHoldSec / 0.85));
    ctx.stroke();
  }
  ctx.restore();

  // Tutorial waypoint beacon
  if (tutorialMarker) {
    ctx.save();
    ctx.translate(tutorialMarker.x, tutorialMarker.y);
    const r = 24 + Math.sin(elapsedSec * 5) * 4;
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.fill();
    ctx.fillStyle = '#E0F2FE';
    ctx.font = 'bold 11px Plus Jakarta Sans, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(tutorialMarker.label, 0, -r - 8);
    ctx.restore();
  }

  // Static Obstacles
  for (const obs of staticObstacles) {
    ctx.save();
    ctx.translate(obs.x, obs.y);
    ctx.rotate(obs.angle);

    if (obs.type === 'wall') {
      ctx.fillStyle = '#334155';
      ctx.fillRect(-obs.width / 2, -obs.height / 2, obs.width, obs.height);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.strokeRect(-obs.width / 2, -obs.height / 2, obs.width, obs.height);
    } else if (obs.type === 'curb') {
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.roundRect(-obs.width / 2, -obs.height / 2, obs.width, obs.height, 4);
      ctx.fill();
      // Hazard yellow/dark curb stripes
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#F59E0B';
      const maxDim = Math.max(obs.width, obs.height);
      for (let d = -maxDim; d < maxDim; d += 26) {
        if (obs.width >= obs.height) {
          ctx.fillRect(d, -obs.height / 2, 12, 6);
          ctx.fillRect(d, obs.height / 2 - 6, 12, 6);
        } else {
          ctx.fillRect(-obs.width / 2, d, 6, 12);
          ctx.fillRect(obs.width / 2 - 6, d, 6, 12);
        }
      }
      ctx.restore();
    } else if (obs.type === 'pillar') {
      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(-obs.width / 2 + 5, -obs.height / 2 + 5, obs.width, obs.height);
      // Concrete block
      ctx.fillStyle = '#64748B';
      ctx.fillRect(-obs.width / 2, -obs.height / 2, obs.width, obs.height);
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3;
      ctx.strokeRect(-obs.width / 2 + 2, -obs.height / 2 + 2, obs.width - 4, obs.height - 4);
    } else if (obs.type === 'cone') {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.arc(2, 3, obs.width / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#EA580C';
      ctx.beginPath();
      ctx.roundRect(-obs.width / 2, -obs.height / 2, obs.width, obs.height, 4);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, obs.width * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc(0, 0, obs.width * 0.14, 0, Math.PI * 2);
      ctx.fill();
    } else if (obs.type === 'dumpster') {
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(-obs.width / 2 + 4, -obs.height / 2 + 5, obs.width, obs.height);
      ctx.fillStyle = '#1E3A5F';
      ctx.beginPath();
      ctx.roundRect(-obs.width / 2, -obs.height / 2, obs.width, obs.height, 5);
      ctx.fill();
      ctx.strokeStyle = '#60A5FA';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-obs.width / 2 + 8, -obs.height / 2 + 6, obs.width - 16, obs.height - 12);
    } else if (obs.type === 'parked_car') {
      ctx.restore();
      drawTopDownVehicle(
        ctx,
        obs.x,
        obs.y,
        obs.angle,
        0,
        {
          id: 'sedan',
          name: 'Parked',
          subtitle: '',
          length: obs.width,
          width: obs.height,
          wheelbase: obs.width * 0.65,
          maxSteerDeg: 35,
          maxForwardSpeed: 0,
          maxReverseSpeed: 0,
          acceleration: 0,
          brakingPower: 0,
          unlockStars: 0,
          handlingLabel: '',
        },
        {
          classId: 'sedan',
          paintId: obs.color === '#DC2626' ? 'crimson' : obs.color === '#2563EB' ? 'cobalt' : obs.color === '#F59E0B' ? 'amber' : obs.color === '#059669' ? 'emerald' : obs.color === '#E2E8F0' ? 'pearl' : 'graphite',
          rimId: 'steel',
          decalId: 'none',
          headlightId: 'halogen',
        },
        {opacity: 0.94}
      );
      continue;
    }

    ctx.restore();
  }

  // Moving Obstacles (Barrier Gates & Patrol Cars)
  for (const mobs of movingObstacles) {
    if (mobs.type === 'barrier_gate') {
      ctx.save();
      ctx.translate(mobs.x, mobs.y);
      ctx.rotate(mobs.angle);

      const factor = mobs.openFactor ?? 0;
      // Gate hinge post
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(0, -mobs.height / 2 - 8, 10, 0, Math.PI * 2);
      ctx.fill();

      // Signal light
      ctx.fillStyle = mobs.isOpen ? '#10B981' : '#EF4444';
      ctx.shadowColor = mobs.isOpen ? '#10B981' : '#EF4444';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(0, -mobs.height / 2 - 8, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Retracting/Swinging striped bar
      const visibleH = mobs.height * (1 - factor * 0.88);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-6, -mobs.height / 2, 12, visibleH);
      ctx.fillStyle = '#F8FAFC';
      for (let y = -mobs.height / 2; y < -mobs.height / 2 + visibleH - 10; y += 22) {
        ctx.fillRect(-6, y, 12, 10);
      }
      ctx.restore();
    } else if (mobs.type === 'moving_car') {
      drawTopDownVehicle(
        ctx,
        mobs.currentX,
        mobs.currentY,
        mobs.currentAngle,
        0,
        {
          id: 'sedan',
          name: 'Patrol',
          subtitle: '',
          length: mobs.width,
          width: mobs.height,
          wheelbase: 60,
          maxSteerDeg: 35,
          maxForwardSpeed: 0,
          maxReverseSpeed: 0,
          acceleration: 0,
          brakingPower: 0,
          unlockStars: 0,
          handlingLabel: '',
        },
        {
          classId: 'sedan',
          paintId: mobs.color === '#3B82F6' ? 'cobalt' : 'pearl',
          rimId: 'spoke5',
          decalId: 'stripes',
          headlightId: 'xenon',
        },
        {nightMode: level.environment === 'night_rain'}
      );
    }
  }

  // Multiplayer Opponents
  for (const opp of opponents) {
    drawTopDownVehicle(
      ctx,
      opp.x,
      opp.y,
      opp.angle,
      opp.steerAngle,
      carSpec,
      opp.vehicle,
      {
        braking: opp.braking,
        reversing: opp.reversing,
        nightMode: level.environment === 'night_rain',
        opacity: opp.finished ? 0.65 : 0.9,
        label: opp.name,
      }
    );
  }

  // Player Vehicle
  drawTopDownVehicle(ctx, car.x, car.y, car.angle, car.steerAngle, carSpec, carConfig, {
    braking: car.braking,
    reversing: car.reversing,
    nightMode: level.environment === 'night_rain',
  });

  // Ultrasonic PDC Proximity Arcs around Player Vehicle
  if (car.nearestObstacleDist < 68) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    const drawSectorArc = (ox: number, oy: number, startAng: number, endAng: number, dist: number) => {
      if (dist >= 68) return;
      const color = dist < 18 ? '#EF4444' : dist < 38 ? '#F59E0B' : '#38BDF8';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(ox, oy, 12, startAng, endAng);
      ctx.stroke();
      if (dist < 38) {
        ctx.beginPath();
        ctx.arc(ox, oy, 19, startAng, endAng);
        ctx.stroke();
      }
    };
    const hx = carSpec.length / 2;
    drawSectorArc(hx, -carSpec.width * 0.3, -Math.PI * 0.45, -Math.PI * 0.1, car.pdcSectors.fl);
    drawSectorArc(hx + 2, 0, -Math.PI * 0.2, Math.PI * 0.2, car.pdcSectors.fc);
    drawSectorArc(hx, carSpec.width * 0.3, Math.PI * 0.1, Math.PI * 0.45, car.pdcSectors.fr);
    drawSectorArc(-hx, -carSpec.width * 0.3, Math.PI * 1.1, Math.PI * 1.45, car.pdcSectors.rl);
    drawSectorArc(-hx - 2, 0, Math.PI * 0.8, Math.PI * 1.2, car.pdcSectors.rc);
    drawSectorArc(-hx, carSpec.width * 0.3, Math.PI * 0.55, Math.PI * 0.9, car.pdcSectors.rr);
    ctx.restore();
  }

  // Night Rain Darkness & Headlight Cutout Overlay
  if (level.environment === 'night_rain') {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 7, 12, 0.62)';
    ctx.fillRect(0, 0, level.worldWidth, level.worldHeight);
    ctx.restore();
  }

  ctx.restore(); // end camera transform

  // Screen-space Rain Particles on night_rain
  if (level.environment === 'night_rain' && rainDrops.length > 0) {
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (const r of rainDrops) {
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x - r.len * 0.25, r.y + r.len);
    }
    ctx.stroke();
  }

  ctx.restore();
}
