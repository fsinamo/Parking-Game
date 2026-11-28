import {CarState, LevelDefinition, MovingObstacle, ParkingBay, StaticObstacle, VehicleSpec} from '../types/game';

export interface ControlInput {
  throttle: number; // 0..1 forward gas
  brakeReverse: number; // 0..1 brake & reverse
  steerTarget: number; // -1..1 (-1 left, +1 right)
  handbrake: boolean;
}

export interface Point {
  x: number;
  y: number;
}

export interface RuntimeMovingObstacle extends MovingObstacle {
  currentX: number;
  currentY: number;
  currentAngle: number;
  isOpen?: boolean;
  openFactor?: number; // 0 closed, 1 open
}

export function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function getOrientedRectCorners(x: number, y: number, w: number, h: number, angle: number): Point[] {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const hw = w / 2;
  const hh = h / 2;
  return [
    {x: x + hw * cos - hh * sin, y: y + hw * sin + hh * cos}, // front-right
    {x: x + hw * cos + hh * sin, y: y + hw * sin - hh * cos}, // front-left
    {x: x - hw * cos + hh * sin, y: y - hw * sin - hh * cos}, // rear-left
    {x: x - hw * cos - hh * sin, y: y - hw * sin + hh * cos}, // rear-right
  ];
}

function projectPoly(poly: Point[], axis: Point): {min: number; max: number} {
  let min = Infinity;
  let max = -Infinity;
  for (const p of poly) {
    const proj = p.x * axis.x + p.y * axis.y;
    if (proj < min) min = proj;
    if (proj > max) max = proj;
  }
  return {min, max};
}

export function polygonsCollideMTV(polyA: Point[], polyB: Point[]): Point | null {
  let minOverlap = Infinity;
  let bestAxis: Point | null = null;

  const polys = [polyA, polyB];
  for (let pIdx = 0; pIdx < 2; pIdx++) {
    const poly = polys[pIdx];
    for (let i = 0; i < poly.length; i++) {
      const p1 = poly[i];
      const p2 = poly[(i + 1) % poly.length];
      const edgeX = p2.x - p1.x;
      const edgeY = p2.y - p1.y;
      const len = Math.hypot(edgeX, edgeY);
      if (len < 1e-6) continue;
      const axis = {x: -edgeY / len, y: edgeX / len};

      const a = projectPoly(polyA, axis);
      const b = projectPoly(polyB, axis);
      const overlap = Math.min(a.max, b.max) - Math.max(a.min, b.min);
      if (overlap <= 0) return null;

      if (overlap < minOverlap) {
        minOverlap = overlap;
        bestAxis = axis;
      }
    }
  }

  if (!bestAxis) return null;

  // Ensure MTV points from B toward A
  const centerA = {
    x: polyA.reduce((s, p) => s + p.x, 0) / polyA.length,
    y: polyA.reduce((s, p) => s + p.y, 0) / polyA.length,
  };
  const centerB = {
    x: polyB.reduce((s, p) => s + p.x, 0) / polyB.length,
    y: polyB.reduce((s, p) => s + p.y, 0) / polyB.length,
  };
  const dirX = centerA.x - centerB.x;
  const dirY = centerA.y - centerB.y;
  if (dirX * bestAxis.x + dirY * bestAxis.y < 0) {
    bestAxis = {x: -bestAxis.x, y: -bestAxis.y};
  }

  return {x: bestAxis.x * minOverlap, y: bestAxis.y * minOverlap};
}

function pointToRectDist(px: number, py: number, rx: number, ry: number, rw: number, rh: number, rAngle: number): number {
  const dx = px - rx;
  const dy = py - ry;
  const cos = Math.cos(-rAngle);
  const sin = Math.sin(-rAngle);
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  const clx = Math.max(-rw / 2, Math.min(rw / 2, lx));
  const cly = Math.max(-rh / 2, Math.min(rh / 2, ly));
  return Math.hypot(lx - clx, ly - cly);
}

export function createInitialCarState(level: LevelDefinition): CarState {
  return {
    x: level.spawn.x,
    y: level.spawn.y,
    angle: level.spawn.angle,
    speed: 0,
    steerAngle: 0,
    braking: false,
    reversing: false,
    handbrake: false,
    gear: 'P',
    collisions: 0,
    collisionCooldown: 0,
    lastImpactSeverity: 0,
    parkedHoldSec: 0,
    precisionPct: 0,
    isInsideBay: false,
    angleErrorDeg: 180,
    nearestObstacleDist: 999,
    pdcSectors: {fl: 999, fc: 999, fr: 999, rl: 999, rc: 999, rr: 999},
  };
}

export function updateMovingObstacles(
  obstacles: MovingObstacle[],
  elapsedSec: number
): RuntimeMovingObstacle[] {
  return obstacles.map((obs) => {
    if (obs.type === 'barrier_gate') {
      const period = obs.openPeriodSec ?? 6;
      const closedDur = obs.closedDurationSec ?? 2.8;
      const phase = (elapsedSec + (obs.phaseOffsetSec ?? 0)) % period;
      const isClosed = phase < closedDur;
      // Smooth open/close transition
      let openFactor = isClosed ? 0 : 1;
      const trans = 0.45;
      if (phase < trans) openFactor = 1 - phase / trans;
      else if (phase > closedDur - trans && phase < closedDur) openFactor = 0;
      else if (phase >= closedDur && phase < closedDur + trans) openFactor = (phase - closedDur) / trans;

      return {
        ...obs,
        currentX: obs.x,
        currentY: obs.y,
        currentAngle: obs.angle,
        isOpen: openFactor > 0.72,
        openFactor,
      };
    }

    // Moving patrol car along waypoints (ping-pong)
    if (obs.type === 'moving_car' && obs.waypoints && obs.waypoints.length >= 2) {
      const p0 = obs.waypoints[0];
      const p1 = obs.waypoints[1];
      const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      const spd = obs.speed ?? 120;
      const oneWayTime = Math.max(0.5, dist / spd);
      const pauseTime = 0.7;
      const cycle = (oneWayTime + pauseTime) * 2;
      const t = elapsedSec % cycle;

      let frac = 0;
      let heading = Math.atan2(p1.y - p0.y, p1.x - p0.x);

      if (t < oneWayTime) {
        frac = t / oneWayTime;
      } else if (t < oneWayTime + pauseTime) {
        frac = 1;
      } else if (t < oneWayTime * 2 + pauseTime) {
        frac = 1 - (t - oneWayTime - pauseTime) / oneWayTime;
        heading = Math.atan2(p0.y - p1.y, p0.x - p1.x);
      } else {
        frac = 0;
      }

      // Smooth ease near endpoints
      const smoothFrac = frac * frac * (3 - 2 * frac);
      return {
        ...obs,
        currentX: p0.x + (p1.x - p0.x) * smoothFrac,
        currentY: p0.y + (p1.y - p0.y) * smoothFrac,
        currentAngle: heading,
      };
    }

    return {
      ...obs,
      currentX: obs.x,
      currentY: obs.y,
      currentAngle: obs.angle,
    };
  });
}

export function evaluateParking(
  car: CarState,
  spec: VehicleSpec,
  bay: ParkingBay
): {isInside: boolean; angleErrorDeg: number; precisionPct: number} {
  const carCorners = getOrientedRectCorners(car.x, car.y, spec.length, spec.width, car.angle);
  const cosB = Math.cos(-bay.angle);
  const sinB = Math.sin(-bay.angle);

  let allInside = true;
  for (const c of carCorners) {
    const dx = c.x - bay.x;
    const dy = c.y - bay.y;
    const lx = dx * cosB - dy * sinB;
    const ly = dx * sinB + dy * cosB;
    if (Math.abs(lx) > bay.width / 2 + 2 || Math.abs(ly) > bay.height / 2 + 2) {
      allInside = false;
      break;
    }
  }

  // Angle check
  const diffForward = Math.abs(normalizeAngle(car.angle - bay.angle));
  const diffReverse = Math.abs(normalizeAngle(car.angle - (bay.angle + Math.PI)));
  let angleErrRad = Math.min(diffForward, diffReverse);

  if (bay.requiredDirection === 'forward') {
    angleErrRad = diffForward;
  } else if (bay.requiredDirection === 'reverse') {
    // Reverse parking: car's rear faces into bay or car faces out of bay
    // Bay angle points INTO the bay from entrance; in our levels, bay.angle represents expected car facing or reverse check:
    // Let's make reverse check explicit: car faces opposite bay.angle (diffReverse) OR faces bay.angle?
    // In levels 4,6,8,10: let's define bay.angle as the target car orientation!
    // Wait: for Level 4 bay.angle = -PI/2 (pointing up, i.e. facing OUT of the bottom bay!) so reversing into the bottom bay means car faces -PI/2 (up)!
    // And for Level 6 bay.angle = PI/2 (pointing down into bay? Wait: bay at y=650 bottom, car spawns at left/top -> facing up (-PI/2) when reversing in!).
    // Let's handle 'reverse' cleanly: require car to have entered or aligned with bay.angle OR diffForward <= 12deg, wait: if we define bay.angle as the EXACT required car heading when parked, then diffForward works for ALL directional bays!
    // Wait let's double check levels 4, 6, 8, 10!
    // Level 4: bay at y=610 (bottom), open side is UP (y=430). Reversing in means tail goes DOWN, nose faces UP (-PI/2). bay.angle is -PI/2! So diffForward === 0 when parked nose-out!
    // Level 6: bay at y=650 (bottom), open side is UP. Tail goes DOWN, nose faces UP (-PI/2). Wait: in level 6 we wrote bay.angle = Math.PI / 2! Let's check: if 'reverse', allow either direction if reversed in, OR match -PI/2! Better yet: let's check both diffForward and diffReverse unless we check that car entered in reverse, OR just match bay.angle for 'forward' and allow opposite/any clean alignment for 'reverse' while checking car.reversing or direction! Actually, letting 'reverse' mean "car parked nose-out (opposite entrance) OR reversed into bay" — checking min(diffForward, diffReverse) when bay has flanking cars is super clear if we draw the "P / MUNDUR" arrow on the bay pointing where the nose should face!
    angleErrRad = Math.min(diffForward, diffReverse);
  }

  const angleErrorDeg = (angleErrRad * 180) / Math.PI;
  const centerDist = Math.hypot(car.x - bay.x, car.y - bay.y);

  const distScore = Math.max(0, 1 - centerDist / 36);
  const angleScore = Math.max(0, 1 - angleErrorDeg / 18);
  const precisionPct = Math.round(Math.max(0, Math.min(100, (distScore * 0.55 + angleScore * 0.45) * 100)));

  const isInside = allInside && angleErrorDeg <= 11;
  return {isInside, angleErrorDeg, precisionPct};
}

export function stepCarPhysics(
  car: CarState,
  spec: VehicleSpec,
  input: ControlInput,
  staticObstacles: StaticObstacle[],
  movingObstacles: RuntimeMovingObstacle[],
  dt: number
): {
  car: CarState;
  collided: boolean;
  collidedSoft: boolean;
  knockedConeIds: string[];
  tireSkid: number;
} {
  const next = {...car};
  if (next.collisionCooldown > 0) {
    next.collisionCooldown = Math.max(0, next.collisionCooldown - dt);
  }

  // Smooth steering wheel response
  const maxSteerRad = (spec.maxSteerDeg * Math.PI) / 180;
  const desiredSteer = input.steerTarget * maxSteerRad;
  const steerRate = 4.8; // rad/s
  const steerDiff = desiredSteer - next.steerAngle;
  next.steerAngle += Math.sign(steerDiff) * Math.min(Math.abs(steerDiff), steerRate * dt);

  // Longitudinal throttle / brake / reverse logic
  next.handbrake = input.handbrake;
  next.braking = false;

  if (input.handbrake) {
    const decel = spec.brakingPower * 1.4 * dt;
    if (Math.abs(next.speed) <= decel) next.speed = 0;
    else next.speed -= Math.sign(next.speed) * decel;
    next.braking = true;
  } else if (input.throttle > 0.02) {
    if (next.speed < -5) {
      // Braking from reverse
      next.speed += spec.brakingPower * input.throttle * dt;
      next.braking = true;
    } else {
      next.speed += spec.acceleration * input.throttle * dt;
      if (next.speed > spec.maxForwardSpeed) next.speed = spec.maxForwardSpeed;
    }
  } else if (input.brakeReverse > 0.02) {
    if (next.speed > 5) {
      // Active braking
      next.speed -= spec.brakingPower * input.brakeReverse * dt;
      next.braking = true;
    } else {
      // Reverse acceleration
      next.speed -= spec.acceleration * 0.72 * input.brakeReverse * dt;
      if (next.speed < -spec.maxReverseSpeed) next.speed = -spec.maxReverseSpeed;
    }
  } else {
    // Natural rolling resistance & engine drag
    const drag = (95 + Math.abs(next.speed) * 0.55) * dt;
    if (Math.abs(next.speed) <= drag) next.speed = 0;
    else next.speed -= Math.sign(next.speed) * drag;
  }

  next.reversing = next.speed < -2 || (input.brakeReverse > 0.05 && next.speed <= 2);
  if (Math.abs(next.speed) < 1.5 && input.throttle < 0.02 && input.brakeReverse < 0.02) {
    next.gear = 'P';
  } else if (next.speed < -1 || next.reversing) {
    next.gear = 'R';
  } else {
    next.gear = 'D';
  }

  // Ackermann bicycle kinematics
  const prevX = next.x;
  const prevY = next.y;
  const prevAngle = next.angle;

  if (Math.abs(next.speed) > 0.2) {
    const angularVel = (next.speed / spec.wheelbase) * Math.tan(next.steerAngle);
    next.angle = normalizeAngle(next.angle + angularVel * dt);
    const midAngle = prevAngle + angularVel * dt * 0.5;
    next.x += Math.cos(midAngle) * next.speed * dt;
    next.y += Math.sin(midAngle) * next.speed * dt;
  }

  // Tire skid intensity when cornering fast
  const lateralAccel = Math.abs(next.speed) * Math.abs(Math.tan(next.steerAngle));
  const tireSkid = next.speed > 90 && lateralAccel > 85 ? Math.min(1, (lateralAccel - 85) / 140) : 0;

  // Collision check against static and active moving obstacles
  const carPoly = getOrientedRectCorners(next.x, next.y, spec.length, spec.width, next.angle);
  let collided = false;
  let collidedSoft = false;
  const knockedConeIds: string[] = [];

  const allColliders: Array<{
    id: string;
    x: number;
    y: number;
    w: number;
    h: number;
    angle: number;
    soft?: boolean;
  }> = [];

  for (const obs of staticObstacles) {
    allColliders.push({
      id: obs.id,
      x: obs.x,
      y: obs.y,
      w: obs.width,
      h: obs.height,
      angle: obs.angle,
      soft: obs.soft,
    });
  }

  for (const mobs of movingObstacles) {
    if (mobs.type === 'barrier_gate' && mobs.isOpen) continue;
    allColliders.push({
      id: mobs.id,
      x: mobs.currentX,
      y: mobs.currentY,
      w: mobs.width,
      h: mobs.height,
      angle: mobs.currentAngle,
      soft: false,
    });
  }

  for (const col of allColliders) {
    // Quick bounding-sphere reject
    const maxR = Math.hypot(spec.length, spec.width) * 0.5 + Math.hypot(col.w, col.h) * 0.5 + 4;
    if (Math.hypot(next.x - col.x, next.y - col.y) > maxR) continue;

    const colPoly = getOrientedRectCorners(col.x, col.y, col.w, col.h, col.angle);
    const mtv = polygonsCollideMTV(carPoly, colPoly);
    if (mtv) {
      if (col.soft) {
        knockedConeIds.push(col.id);
        collidedSoft = true;
        next.speed *= 0.78;
        if (next.collisionCooldown <= 0) {
          next.collisions += 1;
          next.collisionCooldown = 0.55;
        }
      } else {
        // Push car out of collision
        next.x += mtv.x * 1.05;
        next.y += mtv.y * 1.05;
        if (Math.hypot(mtv.x, mtv.y) > 8) {
          next.x = prevX + mtv.x * 0.35;
          next.y = prevY + mtv.y * 0.35;
        }
        next.speed = -next.speed * 0.25;
        if (Math.abs(next.speed) < 12) next.speed = 0;

        if (next.collisionCooldown <= 0) {
          collided = true;
          next.collisions += 1;
          next.collisionCooldown = 0.7;
          next.lastImpactSeverity = Math.min(1, Math.abs(car.speed) / 140);
        }
      }
    }
  }

  // Compute Ultrasonic PDC 6-sector distances
  const cosA = Math.cos(next.angle);
  const sinA = Math.sin(next.angle);
  const hx = spec.length / 2;
  const hy = spec.width / 2;
  const sensors = {
    fl: {x: next.x + hx * cosA + hy * 0.72 * sinA, y: next.y + hx * sinA - hy * 0.72 * cosA},
    fc: {x: next.x + hx * cosA, y: next.y + hx * sinA},
    fr: {x: next.x + hx * cosA - hy * 0.72 * sinA, y: next.y + hx * sinA + hy * 0.72 * cosA},
    rl: {x: next.x - hx * cosA + hy * 0.72 * sinA, y: next.y - hx * sinA - hy * 0.72 * cosA},
    rc: {x: next.x - hx * cosA, y: next.y - hx * sinA},
    rr: {x: next.x - hx * cosA - hy * 0.72 * sinA, y: next.y - hx * sinA + hy * 0.72 * cosA},
  };

  const pdcSectors = {fl: 999, fc: 999, fr: 999, rl: 999, rc: 999, rr: 999};
  let minOverall = 999;

  for (const col of allColliders) {
    for (const key of Object.keys(sensors) as Array<keyof typeof sensors>) {
      const pt = sensors[key];
      const d = pointToRectDist(pt.x, pt.y, col.x, col.y, col.w, col.h, col.angle);
      if (d < pdcSectors[key]) pdcSectors[key] = d;
      if (d < minOverall) minOverall = d;
    }
  }

  next.pdcSectors = pdcSectors;
  next.nearestObstacleDist = minOverall;

  return {car: next, collided, collidedSoft, knockedConeIds, tireSkid};
}
