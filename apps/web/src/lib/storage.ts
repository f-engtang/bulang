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
  /** 上次弹出「给作者点 Star」的时间（null 表示没弹过；关掉后隔 14 天再提醒） */
  starPromptAt: string | null;
  /** 用户已点过 Star / 不再提示 */
  starred: boolean;
}

const DEFAULT_STATE: AppState = {
  baselineAt: null,
  onboardingDone: false,
  favorites: [],
  catchupCount: 0,
  lastCompletedAt: null,
  starPromptAt: null,
  starred: false,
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
    const cached = loadCachedSnapshot();
    // 只有确实更新时才覆盖缓存，避免 CDN 缓存延迟导致旧快照把新缓存写回
    if (cached && new Date(cached.generatedAt) >= new Date(s.generatedAt)) return;
    localStorage.setItem(DATA_KEY, JSON.stringify(s));
  } catch {
    // ignore
  }
}
