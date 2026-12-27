import type { ReactNode } from 'react';
import type { Meme, PlatformId } from '../types';
import { CATEGORY_STYLES, PLATFORM_MAP } from '../lib/platforms';
import { formatDateTimeCN, freshnessLabel } from '../lib/date';
import { Icon } from './Icons';

export function PlatformBadge({ id, active = false }: { id: PlatformId; active?: boolean }) {
  const p = PLATFORM_MAP[id];
  if (!p) return null;
  return (
    <span
      className={`platform-badge ${active ? 'is-active' : ''}`}
      style={{ color: active ? '#fff' : p.color, backgroundColor: active ? p.color : p.soft }}
    >
      <i style={{ backgroundColor: active ? '#fff' : p.color }} />
      {p.short}
    </span>
  );
}

export function CategoryChip({ category }: { category: string }) {
  const s = CATEGORY_STYLES[category] || { color: '#141414', bg: '#EDE7D8' };
  return (
    <span className="cat-chip" style={{ color: s.color, backgroundColor: s.bg }}>
      {category}
    </span>
  );
}

export function HeatBadge({ heat }: { heat: number }) {
  return (
    <span className="heat-badge" title={`热度指数 ${heat}`}>
      <Icon name="flame" size={14} />
      <b>{heat}</b>
    </span>
  );
}

export function DataBadge({
  generatedAt,
  onRefresh,
  refreshing,
}: {
  generatedAt: string;
  onRefresh?: () => void;
  refreshing?: boolean;
}) {
  return (
    <div className="data-badge" title={`数据生成时间：${formatDateTimeCN(generatedAt)}`}>
      <span className="data-badge__dot" />
      <span className="data-badge__text">
        {formatDateTimeCN(generatedAt)} · {freshnessLabel(generatedAt)}
      </span>
      {onRefresh && (
        <button
          type="button"
          className="data-badge__refresh"
          onClick={onRefresh}
          disabled={refreshing}
          aria-label="刷新数据"
          title="刷新热榜与热梗数据"
        >
          <Icon name="refresh" size={15} className={refreshing ? 'spin' : ''} />
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  desc,
  action,
}: {
  title: string;
  desc?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty__face">(・_・;)</div>
      <h3>{title}</h3>
      {desc && <p>{desc}</p>}
      {action}
    </div>
  );
}

export function Marquee({ words }: { words: string[] }) {
  if (!words.length) return null;
  const doubled = [...words, ...words];
  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee__track">
        {doubled.map((w, i) => (
          <span key={`${w}-${i}`} className="marquee__item">
            {w}
            <i>✦</i>
          </span>
        ))}
      </div>
    </div>
  );
}

export function jumpKeyword(m: Pick<Meme, 'title' | 'aliases' | 'category'>): string {
  if (m.title.includes('：') || m.title.includes('《') || m.title.includes(' / ')) {
    return m.aliases[0] || m.title;
  }
  return m.title;
}
