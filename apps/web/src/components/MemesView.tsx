import { useEffect, useMemo, useState } from 'react';
import type { Meme, MemeCategory, Period, PlatformId, Snapshot } from '../types';
import { PERIODS, PLATFORMS, PLATFORM_MAP } from '../lib/platforms';
import { isMemeInPeriod, parseMemeDate } from '../lib/date';
import { EmptyState } from './Bits';
import { MemeCard } from './MemeCard';
import { Icon } from './Icons';

interface MemesViewProps {
  snapshot: Snapshot;
  favoriteIds?: string[];
  onToggleFavorite?: (id: string) => void;
}

const CATEGORIES: MemeCategory[] = [
  '年度榜单',
  '情绪解药',
  'AI冲浪',
  '抽象整活',
  '打工人嘴替',
  '影视综艺',
  '方言上头',
  '校园社交',
];

const PAGE_SIZE = 12;

export function MemesView({ snapshot, favoriteIds, onToggleFavorite }: MemesViewProps) {
  const now = new Date();
  const [period, setPeriod] = useState<Period>('month');
  const [platform, setPlatform] = useState<'all' | PlatformId>('all');
  const [category, setCategory] = useState<'all' | MemeCategory>('all');
  const [query, setQuery] = useState('');
  const [favOnly, setFavOnly] = useState(false);
  const [visible, setVisible] = useState(PAGE_SIZE);

  const periodCounts = useMemo(() => {
    const c: Record<Period, number> = { week: 0, month: 0, quarter: 0, year: 0 };
    for (const m of snapshot.memes) {
      (Object.keys(c) as Period[]).forEach((p) => {
        if (isMemeInPeriod(m, p, now)) c[p] += 1;
      });
    }
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshot]);

  const baseList = useMemo(
    () =>
      snapshot.memes
        .filter((m) => isMemeInPeriod(m, period, now))
        .sort((a, b) => parseMemeDate(b).getTime() - parseMemeDate(a).getTime() || b.heat - a.heat),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [snapshot, period],
  );

  const q = query.trim().toLowerCase();
  const filtered = useMemo(() => {
    return baseList.filter((m: Meme) => {
      if (platform !== 'all' && !m.platforms.includes(platform)) return false;
      if (category !== 'all' && m.category !== category) return false;
      if (favOnly && favoriteIds && !favoriteIds.includes(m.id)) return false;
      if (!q) return true;
      const hay = [m.title, m.aliases.join(' '), m.summary, m.what, m.origin, m.category, m.source]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [baseList, platform, category, favOnly, favoriteIds, q]);

  useEffect(() => {
    setVisible(PAGE_SIZE);
  }, [period, platform, category, favOnly, q]);

  const resetFilters = () => {
    setPlatform('all');
    setCategory('all');
    setQuery('');
    setFavOnly(false);
  };

  const hasFilter = platform !== 'all' || category !== 'all' || q.length > 0 || favOnly;
  const shown = filtered.slice(0, visible);
  const periodMeta = PERIODS.find((p) => p.id === period)!;

  return (
    <div className="view view--memes">
      <header className="page-head">
        <div>
          <span className="eyebrow">MEME LIBRARY · 热梗库</span>
          <h1>把错过的梗，按时间补齐。</h1>
          <p>
            收录 {snapshot.memes.length} 个 2026 热梗，按「本周 / 本月 / 本季 / 今年」滚动归档。选一个平台，点一下直达原平台看热闹。
          </p>
        </div>
        <div className="page-head__stamp" aria-hidden="true">
          <span>2026</span>
          <b>热梗补课</b>
          <i>WEEK · MONTH · QUARTER · YEAR</i>
        </div>
      </header>

      <div className="period-tabs" role="tablist" aria-label="时间范围">
        {PERIODS.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={period === p.id}
            className={`period-tab ${period === p.id ? 'is-active' : ''}`}
            onClick={() => setPeriod(p.id)}
          >
            <span className="period-tab__label">{p.label}</span>
            <span className="period-tab__hint">{p.hint}</span>
            <span className="period-tab__count">{periodCounts[p.id]}</span>
          </button>
        ))}
      </div>

      <div className="toolbar">
        <div className="platform-chips" role="group" aria-label="按平台筛选">
          <button
            type="button"
            className={`chip ${platform === 'all' ? 'is-active' : ''}`}
            onClick={() => setPlatform('all')}
          >
            全部平台
          </button>
          {PLATFORMS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`chip chip--platform ${platform === p.id ? 'is-active' : ''}`}
              style={{ ['--pcolor' as string]: p.color, ['--psoft' as string]: p.soft }}
              onClick={() => setPlatform(platform === p.id ? 'all' : p.id)}
            >
              <i style={{ backgroundColor: p.color }} />
              {p.short}
            </button>
          ))}
        </div>

        <div className="toolbar__row">
          <label className="search-box">
            <Icon name="search" size={18} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜梗名、释义、例句，比如「奶蛙」「不烧心」"
              aria-label="搜索热梗"
            />
            {query && (
              <button type="button" className="search-box__clear" onClick={() => setQuery('')} aria-label="清空搜索">
                <Icon name="close" size={15} />
              </button>
            )}
          </label>

          <label className="select-box">
            <span>类型</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as 'all' | MemeCategory)}
              aria-label="按类型筛选"
            >
              <option value="all">全部类型</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <Icon name="chevronDown" size={16} />
          </label>

          {favoriteIds && onToggleFavorite && (
            <button
              type="button"
              className={`fav-filter ${favOnly ? 'is-active' : ''}`}
              onClick={() => setFavOnly((v) => !v)}
              title="只看收藏"
            >
              <Icon name="heart" size={16} />
              只看收藏
              <span>{favoriteIds.length}</span>
            </button>
          )}
        </div>
      </div>

      <div className="result-bar">
        <span>
          <b>{periodMeta.label}</b> · {platform === 'all' ? '全部平台' : PLATFORM_MAP[platform].name}
          {category !== 'all' ? ` · ${category}` : ''}
          {q ? ` · 搜索「${query.trim()}」` : ''} · 共 <b>{filtered.length}</b> 个梗
        </span>
        {hasFilter && (
          <button type="button" className="link-btn" onClick={resetFilters}>
            清除筛选
          </button>
        )}
      </div>

      {shown.length > 0 ? (
        <>
          <div className="meme-grid">
            {shown.map((m) => (
              <MemeCard
                key={m.id}
                meme={m}
                favorite={favoriteIds?.includes(m.id)}
                onToggleFavorite={onToggleFavorite}
              />
            ))}
          </div>
          {visible < filtered.length && (
            <div className="load-more">
              <button type="button" className="btn btn--ghost btn--lg" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
                再加载 {Math.min(PAGE_SIZE, filtered.length - visible)} 个
                <span className="load-more__count">还剩 {filtered.length - visible} 个</span>
              </button>
            </div>
          )}
        </>
      ) : (
        <EmptyState
          title="这个组合下没有梗"
          desc={
            q
              ? `「${query.trim()}」在${periodMeta.label}里没找到。换个时间段，或者清除筛选再看看。`
              : '换个平台、时间段或类型试试。'
          }
          action={
            <div className="empty__actions">
              {period !== 'year' && q && (
                <button type="button" className="btn btn--primary" onClick={() => setPeriod('year')}>
                  去「今年」里搜
                </button>
              )}
              <button type="button" className="btn btn--ghost" onClick={resetFilters}>
                清除筛选
              </button>
            </div>
          }
        />
      )}
    </div>
  );
}
