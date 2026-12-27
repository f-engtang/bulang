import { useState } from 'react';
import type { KeyboardEvent, MouseEvent } from 'react';
import type { Meme } from '../types';
import { PLATFORM_MAP, openExternal, searchUrl } from '../lib/platforms';
import { formatMemeDate, parseMemeDate } from '../lib/date';
import { CategoryChip, HeatBadge, jumpKeyword } from './Bits';
import { Icon } from './Icons';

interface MemeCardProps {
  meme: Meme;
  featured?: boolean;
  favorite?: boolean;
  onToggleFavorite?: (id: string) => void;
  defaultOpen?: boolean;
}

function isNewMeme(meme: Meme): boolean {
  if (meme.precision !== 'day') return false;
  const d = parseMemeDate(meme);
  return Date.now() - d.getTime() <= 7 * 24 * 3600 * 1000 && d.getTime() <= Date.now() + 24 * 3600 * 1000;
}

export function MemeCard({ meme, featured, favorite, onToggleFavorite, defaultOpen }: MemeCardProps) {
  const [open, setOpen] = useState(Boolean(defaultOpen));
  const keyword = jumpKeyword(meme);
  const fresh = isNewMeme(meme);

  const toggle = () => setOpen((v) => !v);
  const onCardClick = (e: MouseEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest('button, a')) return;
    toggle();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggle();
    }
  };

  return (
    <article
      className={`meme-card ${featured ? 'meme-card--featured' : ''} ${open ? 'is-open' : ''}`}
      onClick={onCardClick}
      onKeyDown={onKeyDown}
      tabIndex={0}
      aria-label={`${meme.title}，${meme.summary}`}
    >
      <div className="meme-card__top">
        <CategoryChip category={meme.category} />
        {fresh && <span className="new-flag">NEW</span>}
        {featured && <span className="pick-flag">本期头条</span>}
        <span className="meme-card__date">{formatMemeDate(meme)}</span>
        <HeatBadge heat={meme.heat} />
        {onToggleFavorite && (
          <button
            type="button"
            className={`fav-btn ${favorite ? 'is-active' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(meme.id);
            }}
            aria-label={favorite ? '取消收藏' : '收藏'}
            title={favorite ? '取消收藏' : '收藏到我的补课档案'}
          >
            <Icon name="heart" size={17} />
          </button>
        )}
      </div>

      <h3 className="meme-card__title">{meme.title}</h3>
      {meme.aliases.length > 0 && (
        <p className="meme-card__aliases">也叫：{meme.aliases.slice(0, 3).join(' / ')}</p>
      )}
      <p className="meme-card__summary">{meme.summary}</p>

      <div className="meme-card__platforms">
        {meme.platforms.map((pid) => {
          const p = PLATFORM_MAP[pid];
          if (!p) return null;
          return (
            <button
              key={pid}
              type="button"
              className="jump-btn"
              style={{ ['--pcolor' as string]: p.color, ['--psoft' as string]: p.soft }}
              onClick={(e) => {
                e.stopPropagation();
                void openExternal(searchUrl(pid, keyword));
              }}
              title={`去${p.name}搜索「${keyword}」`}
            >
              去{p.short}看
              <Icon name="arrowUpRight" size={14} />
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className="meme-card__toggle"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          toggle();
        }}
      >
        {open ? '收起' : '展开补课'}
        <Icon name="chevronDown" size={16} className={open ? 'rot180' : ''} />
      </button>

      {open && (
        <div className="meme-card__detail">
          <div className="detail-row">
            <span className="detail-label">是什么</span>
            <p>{meme.what}</p>
          </div>
          <div className="detail-row">
            <span className="detail-label">出处</span>
            <p>{meme.origin}</p>
          </div>
          {meme.example && (
            <div className="detail-row detail-row--example">
              <span className="detail-label">怎么用</span>
              <p>“{meme.example}”</p>
            </div>
          )}
          <div className="meme-card__source">资料：{meme.source}</div>
        </div>
      )}
    </article>
  );
}
