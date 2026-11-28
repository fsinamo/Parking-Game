export type ScreenTab = 'play' | 'garage' | 'leaderboard' | 'multiplayer';

export type GameMode =
  | 'MENU'
  | 'TUTORIAL'
  | 'PLAYING'
  | 'PAUSED'
  | 'LEVEL_COMPLETE'
  | 'GAME_OVER'
  | 'MULTIPLAYER_PLAYING'
  | 'MULTIPLAYER_RESULTS';

export type VehicleClassId = 'hatchback' | 'sedan' | 'suv' | 'sport' | 'pickup';

export type RimStyleId = 'steel' | 'spoke5' | 'turbine' | 'forged_gold' | 'carbon';

export type DecalStyleId = 'none' | 'stripes' | 'valet01' | 'checker' | 'side_flame';

export type HeadlightTintId = 'halogen' | 'xenon' | 'ice_blue' | 'rally_gold';

export interface VehicleConfig {
  classId: VehicleClassId;
  paintId: string;
  rimId: RimStyleId;
  decalId: DecalStyleId;
  headlightId: HeadlightTintId;
}

export interface VehicleSpec {
  id: VehicleClassId;
  name: string;
  subtitle: string;
  length: number; // px (1m ≈ 22px)
  width: number; // px
  wheelbase: number; // px
  maxSteerDeg: number;
  maxForwardSpeed: number; // px/s
  maxReverseSpeed: number; // px/s
  acceleration: number; // px/s^2
  brakingPower: number; // px/s^2
  unlockStars: number;
  handlingLabel: string;
}

export interface AvatarConfig {
  skinTone: string;
  hairStyle: 'neat' | 'pompadour' | 'hijab' | 'cap' | 'helmet' | 'ponytail';
  hairColor: string;
  expression: 'confident' | 'focused' | 'smile' | 'shades' | 'aviator';
  bgColor: string;
  frameId: 'silver' | 'amber' | 'carbon' | 'emerald' | 'crown';
  accentColor: string;
}

export type ObstacleType =
  | 'wall'
  | 'curb'
  | 'pillar'
  | 'parked_car'
  | 'cone'
  | 'dumpster'
  | 'barrier_gate'
  | 'moving_car';

export interface StaticObstacle {
  id: string;
  type: ObstacleType;
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number; // radians
  color?: string;
  soft?: boolean; // e.g., cones give minor scrape & knock away
}

export interface MovingObstacle {
  id: string;
  type: 'moving_car' | 'barrier_gate';
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  color?: string;
  // Waypoints for moving_car
  waypoints?: Array<{x: number; y: number}>;
  speed?: number; // px/s
  // Gate timing for barrier_gate
  openPeriodSec?: number;
  closedDurationSec?: number;
  phaseOffsetSec?: number;
}

export interface ParkingBay {
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number; // radians, 0 means car faces +X (right), -PI/2 means up
  requiredDirection?: 'any' | 'forward' | 'reverse';
  label?: string;
}

export type EnvironmentType = 'day_asphalt' | 'dusk_deck' | 'indoor_garage' | 'night_rain';

export interface LevelDefinition {
  id: number;
  title: string;
  subtitle: string;
  difficulty: 'Pemula' | 'Menengah' | 'Mahir' | 'Pakar';
  environment: EnvironmentType;
  worldWidth: number;
  worldHeight: number;
  parTimeSec: number;
  maxCollisions: number;
  spawn: {x: number; y: number; angle: number};
  bay: ParkingBay;
  staticObstacles: StaticObstacle[];
  movingObstacles: MovingObstacle[];
  decorativeMarkings?: Array<{
    type: 'arrow' | 'crosswalk' | 'bay_occupied' | 'lane_line';
    x: number;
    y: number;
    width?: number;
    height?: number;
    angle?: number;
  }>;
}

export interface CarState {
  x: number;
  y: number;
  angle: number; // heading radians
  speed: number; // signed scalar velocity along heading (+ forward, - reverse)
  steerAngle: number; // front wheel angle radians
  braking: boolean;
  reversing: boolean;
  handbrake: boolean;
  gear: 'P' | 'D' | 'R';
  collisions: number;
  collisionCooldown: number;
  lastImpactSeverity: number;
  parkedHoldSec: number;
  precisionPct: number;
  isInsideBay: boolean;
  angleErrorDeg: number;
  nearestObstacleDist: number;
  pdcSectors: {
    fl: number;
    fc: number;
    fr: number;
    rl: number;
    rc: number;
    rr: number;
  };
}

export interface LevelProgress {
  bestStars: number;
  bestScore: number;
  bestTimeSec: number;
  bestPrecision: number;
  completed: boolean;
}

export interface PlayerProfile {
  playerId: string;
  playerName: string;
  avatar: AvatarConfig;
  vehicle: VehicleConfig;
  totalScore: number;
  levelProgress: Record<number, LevelProgress>;
  tutorialCompleted: boolean;
  touchControlStyle: 'wheel' | 'buttons';
  soundEnabled: boolean;
}

export interface LeaderboardEntry {
  id: string;
  playerId: string;
  playerName: string;
  avatar: AvatarConfig;
  vehicleClass: VehicleClassId;
  paintId: string;
  levelId: number; // 0 for total aggregate, 1..10 for specific level
  score: number;
  stars: number;
  timeSec: number;
  precisionPct: number;
  createdAt: string;
  isOfflinePending?: boolean;
}

export interface MultiplayerPlayer {
  id: string;
  name: string;
  avatar: AvatarConfig;
  vehicle: VehicleConfig;
  ready: boolean;
  slotIndex: number;
  x: number;
  y: number;
  angle: number;
  steerAngle: number;
  speed: number;
  braking: boolean;
  reversing: boolean;
  progressPct: number;
  finished: boolean;
  finishTimeSec: number | null;
  collisions: number;
  precisionPct: number;
  rank: number | null;
}

export interface MultiplayerRoomInfo {
  code: string;
  levelId: number;
  hostId: string;
  status: 'waiting' | 'countdown' | 'playing' | 'finished';
  players: MultiplayerPlayer[];
  countdownSec: number;
  createdAt: number;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  text: string;
  timestamp: number;
}
