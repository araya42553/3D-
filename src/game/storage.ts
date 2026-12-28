import type { LeaderboardEntry, LevelRecord, PlayerProfile, ScoreBreakdown } from './types';

const PROFILES_KEY = 'rainsafe_town_profiles_v1';
const LAST_PLAYER_KEY = 'rainsafe_town_last_player_v1';
const REMEMBER_KEY = 'rainsafe_town_remember_v1';

type ProfileStore = Record<string, PlayerProfile>;

function safeReadStore(): ProfileStore {
  try {
    const raw = window.localStorage.getItem(PROFILES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object') {
      return parsed as ProfileStore;
    }
    return {};
  } catch {
    return {};
  }
}

function safeWriteStore(store: ProfileStore): void {
  try {
    window.localStorage.setItem(PROFILES_KEY, JSON.stringify(store));
  } catch {
    // ignore storage quota errors gracefully
  }
}

export function getRememberPlayer(): boolean {
  try {
    const val = window.localStorage.getItem(REMEMBER_KEY);
    if (val === null) return true; // default: remember player name
    return val === 'true';
  } catch {
    return true;
  }
}

export function setRememberPlayer(remember: boolean): void {
  try {
    window.localStorage.setItem(REMEMBER_KEY, remember ? 'true' : 'false');
    if (!remember) {
      window.localStorage.removeItem(LAST_PLAYER_KEY);
    }
  } catch {
    // ignore
  }
}

export function getLastPlayerName(): string {
  if (!getRememberPlayer()) return '';
  try {
    return window.localStorage.getItem(LAST_PLAYER_KEY) ?? '';
  } catch {
    return '';
  }
}

export function getSavedProfiles(): PlayerProfile[] {
  const store = safeReadStore();
  return Object.values(store)
    .filter((p) => p && typeof p.name === 'string' && p.name.trim().length > 0)
    .sort((a, b) => b.lastPlayedAt.localeCompare(a.lastPlayedAt))
    .slice(0, 6);
}

export function removeSavedProfile(name: string): void {
  const key = name.trim().toLowerCase();
  const store = safeReadStore();
  if (store[key]) {
    delete store[key];
    safeWriteStore(store);
  }
  try {
    const last = window.localStorage.getItem(LAST_PLAYER_KEY);
    if (last && last.trim().toLowerCase() === key) {
      window.localStorage.removeItem(LAST_PLAYER_KEY);
    }
  } catch {
    // ignore
  }
}

export function loadOrCreateProfile(rawName: string, remember = true): PlayerProfile {
  const name = rawName.trim().slice(0, 28) || 'วิศวกรชุมชน';
  const key = name.toLowerCase();
  const store = safeReadStore();
  const now = new Date().toISOString();

  let profile = store[key];
  if (!profile) {
    profile = {
      name,
      createdAt: now,
      lastPlayedAt: now,
      records: {},
    };
  } else {
    profile = {
      ...profile,
      name,
      lastPlayedAt: now,
    };
  }

  store[key] = profile;
  safeWriteStore(store);

  setRememberPlayer(remember);
  try {
    if (remember) {
      window.localStorage.setItem(LAST_PLAYER_KEY, name);
    } else {
      window.localStorage.removeItem(LAST_PLAYER_KEY);
    }
  } catch {
    // ignore
  }

  return profile;
}

export function saveLevelResult(
  profile: PlayerProfile,
  levelId: number,
  result: ScoreBreakdown
): PlayerProfile {
  if (!result.won || result.stars === 0) return profile;

  const store = safeReadStore();
  const key = profile.name.toLowerCase();
  const now = new Date().toISOString();
  const existing = store[key] ?? profile;
  const prev = existing.records[levelId];

  const updatedRecord: LevelRecord = {
    bestScore: prev ? Math.max(prev.bestScore, result.totalScore) : result.totalScore,
    bestStars: prev
      ? (Math.max(prev.bestStars, result.stars) as 1 | 2 | 3)
      : (result.stars as 1 | 2 | 3),
    bestTimeRemaining: prev
      ? Math.max(prev.bestTimeRemaining, result.timeRemaining)
      : result.timeRemaining,
    completions: (prev?.completions ?? 0) + 1,
    updatedAt: now,
  };

  const nextProfile: PlayerProfile = {
    ...existing,
    lastPlayedAt: now,
    records: {
      ...existing.records,
      [levelId]: updatedRecord,
    },
  };

  store[key] = nextProfile;
  safeWriteStore(store);
  return nextProfile;
}

export function getLeaderboard(): LeaderboardEntry[] {
  const store = safeReadStore();
  const list: LeaderboardEntry[] = Object.values(store).map((p) => {
    const records = Object.values(p.records);
    const totalScore = records.reduce((acc, r) => acc + r.bestScore, 0);
    const totalStars = records.reduce((acc, r) => acc + r.bestStars, 0);
    return {
      playerName: p.name,
      totalScore,
      totalStars,
      levelsCleared: records.length,
      lastPlayedAt: p.lastPlayedAt,
    };
  });

  return list
    .filter((entry) => entry.playerName.length > 0)
    .sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      return b.lastPlayedAt.localeCompare(a.lastPlayedAt);
    })
    .slice(0, 8);
}

export function getTotalStats(profile: PlayerProfile): {
  totalScore: number;
  totalStars: number;
  clearedCount: number;
} {
  const records = Object.values(profile.records);
  return {
    totalScore: records.reduce((sum, r) => sum + r.bestScore, 0),
    totalStars: records.reduce((sum, r) => sum + r.bestStars, 0),
    clearedCount: records.length,
  };
}
