import type { Snapshot } from '../types';

const STATE_KEY = 'bulang:state:v1';
const DATA_KEY = 'bulang:data-cache:v1';

export interface AppState {
  /** 断网起点：从这一刻之后的内容都算“错过的” */
  baselineAt: string | null;
  onboardingDone: boolean;
  favorites: string[];
  catchupCount: number;
  lastCompletedAt: string | null;
}

const DEFAULT_STATE: AppState = {
  baselineAt: null,
  onboardingDone: false,
  favorites: [],
  catchupCount: 0,
  lastCompletedAt: null,
};

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      ...DEFAULT_STATE,
      ...parsed,
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // 隐私模式或存储已满时静默失败，不影响浏览
  }
}

export function isValidSnapshot(x: unknown): x is Snapshot {
  if (!x || typeof x !== 'object') return false;
  const s = x as Partial<Snapshot>;
  return (
    s.schema === 1 &&
    typeof s.generatedAt === 'string' &&
    typeof s.edition === 'string' &&
    Array.isArray(s.memes) &&
    Array.isArray(s.topics) &&
    s.memes.length > 0
  );
}

export function loadCachedSnapshot(): Snapshot | null {
  try {
    const raw = localStorage.getItem(DATA_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isValidSnapshot(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveCachedSnapshot(s: Snapshot): void {
  try {
    localStorage.setItem(DATA_KEY, JSON.stringify(s));
  } catch {
    // ignore
  }
}
