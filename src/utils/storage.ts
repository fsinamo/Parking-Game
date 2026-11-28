import {DEFAULT_AVATAR} from '../data/avatars';
import {LeaderboardEntry, LevelProgress, PlayerProfile} from '../types/game';

const PROFILE_KEY = 'parkirpro_profile_v1';
const PENDING_SCORES_KEY = 'parkirpro_pending_scores_v1';
const CACHED_LB_KEY = 'parkirpro_cached_lb_v1';

export function createDefaultProfile(): PlayerProfile {
  return {
    playerId: `drv-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`,
    playerName: 'Pengemudi Baru',
    avatar: {...DEFAULT_AVATAR},
    vehicle: {
      classId: 'hatchback',
      paintId: 'crimson',
      rimId: 'steel',
      decalId: 'none',
      headlightId: 'halogen',
    },
    totalScore: 0,
    levelProgress: {},
    tutorialCompleted: false,
    touchControlStyle: 'wheel',
    soundEnabled: true,
  };
}

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) {
      const def = createDefaultProfile();
      saveProfile(def);
      return def;
    }
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const def = createDefaultProfile();
    return {
      ...def,
      ...parsed,
      avatar: {...def.avatar, ...(parsed.avatar ?? {})},
      vehicle: {...def.vehicle, ...(parsed.vehicle ?? {})},
      levelProgress: parsed.levelProgress ?? {},
    };
  } catch {
    return createDefaultProfile();
  }
}

export function saveProfile(profile: PlayerProfile) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore quota errors
  }
}

export function getTotalStars(progress: Record<number, LevelProgress>): number {
  return Object.values(progress).reduce((sum, p) => sum + (p.bestStars || 0), 0);
}

export function getCompletedCount(progress: Record<number, LevelProgress>): number {
  return Object.values(progress).filter((p) => p.completed).length;
}

export function calculateLevelResult(
  timeSec: number,
  parTimeSec: number,
  collisions: number,
  precisionPct: number
): {stars: number; score: number} {
  let stars = 1;
  if (collisions <= 1 && timeSec <= parTimeSec * 1.15 && precisionPct >= 70) {
    stars = 3;
  } else if (collisions <= 2 && timeSec <= parTimeSec * 1.55) {
    stars = 2;
  }

  const baseScore = 1500;
  const timeBonus = Math.max(0, Math.round((parTimeSec * 1.8 - timeSec) * 35));
  const precisionBonus = Math.round(precisionPct * 6.5);
  const collisionPenalty = collisions * 240;
  const score = Math.max(300, baseScore + timeBonus + precisionBonus - collisionPenalty);

  return {stars, score};
}

// Offline Queue for Global Leaderboard
export function getPendingScores(): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(PENDING_SCORES_KEY);
    return raw ? (JSON.parse(raw) as LeaderboardEntry[]) : [];
  } catch {
    return [];
  }
}

export function queueOfflineScore(entry: LeaderboardEntry) {
  try {
    const list = getPendingScores();
    list.push({...entry, isOfflinePending: true});
    localStorage.setItem(PENDING_SCORES_KEY, JSON.stringify(list.slice(-30)));
  } catch {
    // ignore
  }
}

export async function flushPendingScores(): Promise<number> {
  const pending = getPendingScores();
  if (pending.length === 0) return 0;

  const remaining: LeaderboardEntry[] = [];
  let synced = 0;

  for (const item of pending) {
    try {
      const res = await fetch('/api/leaderboard', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(item),
      });
      if (res.ok) {
        synced += 1;
      } else {
        remaining.push(item);
      }
    } catch {
      remaining.push(item);
    }
  }

  try {
    localStorage.setItem(PENDING_SCORES_KEY, JSON.stringify(remaining));
  } catch {
    // ignore
  }
  return synced;
}

export function cacheLeaderboard(levelId: number, entries: LeaderboardEntry[]) {
  try {
    const raw = localStorage.getItem(CACHED_LB_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, LeaderboardEntry[]>) : {};
    map[String(levelId)] = entries;
    localStorage.setItem(CACHED_LB_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function getCachedLeaderboard(levelId: number): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(CACHED_LB_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, LeaderboardEntry[]>) : {};
    return map[String(levelId)] ?? [];
  } catch {
    return [];
  }
}
