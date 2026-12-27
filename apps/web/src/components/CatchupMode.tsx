import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Meme, Topic } from '../types';
import { LIVE_PLATFORMS, PLATFORM_MAP, openExternal, safeExternalUrl, searchUrl } from '../lib/platforms';
import { TOPICS_PER_PLATFORM } from '../lib/digest';
import { formatMemeDate } from '../lib/date';
import { jumpKeyword } from './Bits';
import { CategoryChip, HeatBadge } from './Bits';
import { Icon } from './Icons';
import { Logo } from './Logo';

type Step = { kind: 'meme'; meme: Meme } | { kind: 'topic'; topic: Topic };

interface CatchupModeProps {
  memes: Meme[];
  topics: Topic[];
  onClose: () => void;
  onComplete: () => void;
}

export function CatchupMode({ memes, topics, onClose, onComplete }: CatchupModeProps) {
  const steps = useMemo<Step[]>(() => {
    const arr: Step[] = memes.map((m) => ({ kind: 'meme', meme: m }));
    for (const p of LIVE_PLATFORMS) {
      const list = topics
        .filter((t) => t.platform === p.id)
        .sort((a, b) => a.rank - b.rank)
        .slice(0, TOPICS_PER_PLATFORM);
      for (const t of list) arr.push({ kind: 'topic', topic: t });
    }
    return arr;
  }, [memes, topics]);

  const [idx, setIdx] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [finished, setFinished] = useState(false);
  const stageRef = useRef<HTMLElement>(null);

  const advance = useCallback(
    (learned: boolean) => {
      setResults((prev) => {
        const next = [...prev];
        next[idx] = learned;
        return next;
      });
      if (idx + 1 >= steps.length) setFinished(true);
      else setIdx(idx + 1);
    },
    [idx, steps.length],
  );

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    stageRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [idx, finished]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (finished) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        advance(true);
      } else if (e.key === 'ArrowLeft' && idx > 0) {
        e.preventDefault();
        setIdx(idx - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [advance, finished, idx, onClose]);

  if (steps.length === 0) return null;

  const step = steps[Math.min(idx, steps.length - 1)];
  const learnedCount = results.filter(Boolean).length;
  const totalMemes = memes.length;
  const totalTopics = steps.length - totalMemes;
  const learnedMemes = steps.filter((s, i) => s.kind === 'meme' && results[i]).length;
  const learnedTopics = steps.filter((s, i) => s.kind === 'topic' && results[i]).length;
  const progress = finished ? 100 : Math.round((idx / steps.length) * 100);

  return (
    <div className="catchup" role="dialog" aria-modal="true" aria-label="一键补课">
      <header className="catchup__bar">
        <Logo compact />
        <div className="catchup__progress">
          <span>{finished ? '补课完成' : '补课进度'}</span>
          <div className="catchup__bar-track">
            <i style={{ width: `${progress}%` }} />
          </div>
          <b>{finished ? `${steps.length}/${steps.length}` : `${idx + 1}/${steps.length}`}</b>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="退出补课">
          <Icon name="close" size={22} />
        </button>
      </header>

      {finished ? (
        <main className="catchup__finish" ref={stageRef}>
          <div className="finish__confetti" aria-hidden="true">
            <i /> <i /> <i /> <i /> <i /> <i /> <i /> <i />
          </div>
          <span className="eyebrow">REPORT · 补课报告</span>
          <h2>
            补课完成，
            <br />
            <em>欢迎回到 5G 网。</em>
          </h2>
          <p className="finish__lead">
            这一轮你补了 <b>{learnedCount}</b> 条，跳过 <b>{steps.length - learnedCount}</b> 条。错过的热闹已经接上了，没接上的也不耽误吃饭。
          </p>
          <div className="finish__stats">
            <div className="finish-stat finish-stat--lime">
              <span>新梗</span>
              <b>
                {learnedMemes}
                <small>/{totalMemes}</small>
              </b>
              <i>个</i>
            </div>
            <div className="finish-stat finish-stat--coral">
              <span>平台热榜</span>
              <b>
                {learnedTopics}
                <small>/{totalTopics}</small>
              </b>
              <i>条</i>
            </div>
            <div className="finish-stat finish-stat--paper">
              <span>跳过</span>
              <b>{steps.length - learnedCount}</b>
              <i>条</i>
            </div>
          </div>
          <div className="finish__actions">
            <button type="button" className="btn btn--primary btn--lg" onClick={onComplete}>
              <Icon name="check" size={19} />
              收下报告，更新断网起点
            </button>
            <button type="button" className="btn btn--ghost" onClick={onClose}>
              先不更新，再看看
            </button>
          </div>
          <p className="finish__note">更新后，下次补课只显示这之后的新内容。记录只保存在本机。</p>
        </main>
      ) : (
        <main className="catchup__stage" ref={stageRef}>
          <div className="catchup__inner">
            <div className="catchup__stepno">
              <span>
                STEP {String(idx + 1).padStart(2, '0')} / {steps.length}
              </span>
              {step.kind === 'meme' ? <em>新梗</em> : <em className="is-topic">平台热榜</em>}
            </div>

            {step.kind === 'meme' ? (
              <article className="catchup-card">
                <div className="catchup-card__meta">
                  <CategoryChip category={step.meme.category} />
                  <span>{formatMemeDate(step.meme)}</span>
                  <HeatBadge heat={step.meme.heat} />
                </div>
                <h2>{step.meme.title}</h2>
                {step.meme.aliases.length > 0 && (
                  <p className="catchup-card__aliases">也叫：{step.meme.aliases.join(' / ')}</p>
                )}
                <p className="catchup-card__summary">{step.meme.summary}</p>

                <div className="catchup-card__blocks">
                  <div className="catchup-block">
                    <span>是什么</span>
                    <p>{step.meme.what}</p>
                  </div>
                  <div className="catchup-block">
                    <span>出处 / 来历</span>
                    <p>{step.meme.origin}</p>
                  </div>
                  {step.meme.example && (
                    <div className="catchup-block catchup-block--example">
                      <span>怎么用</span>
                      <p>“{step.meme.example}”</p>
                    </div>
                  )}
                </div>

                <div className="catchup-card__jump">
                  <span>去原平台看：</span>
                  {step.meme.platforms.map((pid) => {
                    const p = PLATFORM_MAP[pid];
                    const keyword = jumpKeyword(step.meme);
                    return (
                      <button
                        key={pid}
                        type="button"
                        className="jump-btn jump-btn--lg"
                        style={{ ['--pcolor' as string]: p.color, ['--psoft' as string]: p.soft }}
                        onClick={() => void openExternal(searchUrl(pid, keyword))}
                      >
                        {p.short}
                        <Icon name="arrowUpRight" size={15} />
                      </button>
                    );
                  })}
                </div>
              </article>
            ) : (
              <article className="catchup-card catchup-card--topic">
                <div className="catchup-card__meta">
                  <span
                    className="platform-badge is-active"
                    style={{ backgroundColor: PLATFORM_MAP[step.topic.platform].color }}
                  >
                    <i style={{ backgroundColor: '#fff' }} />
                    {PLATFORM_MAP[step.topic.platform].name}
                  </span>
                  <span>热榜第 {step.topic.rank} 条</span>
                  {step.topic.tag && <span className="topic-tag">{step.topic.tag}</span>}
                </div>
                <h2>{step.topic.title}</h2>
                {step.topic.desc && <p className="catchup-card__summary">{step.topic.desc}</p>}
                <div className="catchup-card__jump">
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() =>
                      void openExternal(safeExternalUrl(step.topic.url) || searchUrl(step.topic.platform, step.topic.title))
                    }
                  >
                    去{PLATFORM_MAP[step.topic.platform].short}看原帖
                    <Icon name="arrowUpRight" size={16} />
                  </button>
                  <span className="catchup-card__jump-note">会在浏览器打开原平台页面</span>
                </div>
              </article>
            )}

            <div className="catchup__actions">
              <button type="button" className="btn btn--ghost" onClick={() => advance(false)}>
                先跳过
              </button>
              <button type="button" className="btn btn--primary btn--lg" onClick={() => advance(true)}>
                {idx + 1 >= steps.length ? '补完了，看报告' : '学会了，下一个'}
                <Icon name="arrowRight" size={19} />
              </button>
            </div>
            <p className="catchup__tip">
              {idx > 0 && (
                <button type="button" className="link-btn" onClick={() => setIdx(idx - 1)}>
                  <Icon name="arrowLeft" size={14} /> 上一条
                </button>
              )}
              <span>键盘 ← → 切换 · Esc 退出</span>
            </p>
          </div>
        </main>
      )}
    </div>
  );
}
