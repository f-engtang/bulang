import type { Meme, Period, PlatformId } from '../types';

export const DAY_MS = 24 * 60 * 60 * 1000;

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

const PERIOD_DAYS: Record<Period, number> = {
  week: 6,
  month: 29,
  quarter: 89,
  year: 364,
};

/** 滚动窗口：本周=近7天，本月=近30天，本季=近90天，今年=近365天 */
export function periodStart(period: Period, now = new Date()): Date {
  return addDays(startOfDay(now), -PERIOD_DAYS[period]);
}

export function parseMemeDate(m: Pick<Meme, 'date' | 'precision'>): Date {
  const [y, mo, d] = m.date.split('-').map(Number);
  if (m.precision === 'month') return new Date(y, (mo || 1) - 1, 1);
  return new Date(y, (mo || 1) - 1, d || 1);
}

const sameMonth = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();

export function isMemeInPeriod(m: Meme, period: Period, now = new Date()): boolean {
  const d = parseMemeDate(m);
  const start = periodStart(period, now);
  if (m.precision === 'month') {
    // 只有年月可靠时：当月条目一律算入，避免月初被滚动窗口误伤
    return sameMonth(d, now) || d >= start;
  }
  return d >= start && d <= addDays(now, 1);
}

/** 断网期间错过的梗：按天归档的严格晚于断网起点；按月归档的当月条目宽松纳入 */
export function isMemeAfter(m: Meme, baseline: Date, now = new Date()): boolean {
  const d = parseMemeDate(m);
  if (m.precision === 'month') {
    return sameMonth(d, baseline) || (d > baseline && d <= addDays(now, 1));
  }
  return d > baseline && d <= addDays(now, 1);
}

export function daysBetween(from: Date, to = new Date()): number {
  return Math.max(0, Math.floor((startOfDay(to).getTime() - startOfDay(from).getTime()) / DAY_MS));
}

export function formatMemeDate(m: Pick<Meme, 'date' | 'precision'>): string {
  const [y, mo, d] = m.date.split('-').map(Number);
  if (m.precision === 'month') return `${y}年${mo}月`;
  return `${y}年${mo}月${d}日`;
}

export function formatShortDate(m: Pick<Meme, 'date' | 'precision'>): string {
  const [, mo, d] = m.date.split('-').map(Number);
  if (m.precision === 'month') return `${mo}月`;
  return `${mo}.${String(d).padStart(2, '0')}`;
}

export function formatDateCN(input: Date | string): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

export function formatDateTimeCN(input: Date | string): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${d.getMonth() + 1}月${d.getDate()}日 ${hh}:${mm}`;
}

export function toDateInputValue(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** 把 yyyy-mm-dd 解析为本地当天 23:59:59（当天视为已上网，从次日 0 点起的内容才算错过；与「上次断网日期」文案一致） */
export function dateInputToBaseline(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 59);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

export function formatCount(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return '';
  if (n >= 100_000_000) return `${(n / 100_000_000).toFixed(1).replace(/\.0$/, '')}亿`;
  if (n >= 10_000) return `${(n / 10_000).toFixed(1).replace(/\.0$/, '')}万`;
  return String(Math.round(n));
}

export const HOT_SUFFIX: Record<PlatformId, string> = {
  weibo: '热度',
  douyin: '热度',
  bilibili: '播放',
  xiaohongshu: '热度',
  tieba: '讨论',
  baidu: '热度',
  toutiao: '热度',
};

export function isFresh(generatedAt: string, now = new Date(), hours = 36): boolean {
  return now.getTime() - new Date(generatedAt).getTime() <= hours * 3600 * 1000;
}

export function freshnessLabel(generatedAt: string, now = new Date()): string {
  const diff = now.getTime() - new Date(generatedAt).getTime();
  if (diff < 60 * 60 * 1000) return '刚刚更新';
  if (diff < 24 * 60 * 60 * 1000) return `${Math.max(1, Math.round(diff / 3600000))} 小时前更新`;
  return `${Math.floor(diff / DAY_MS)} 天前更新`;
}
