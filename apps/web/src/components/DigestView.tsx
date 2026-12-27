import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { Meme, PlatformId, Snapshot, Tab, Topic } from '../types';
import { LIVE_PLATFORMS, PLATFORM_MAP } from '../lib/platforms';
import {
  daysBetween,
  formatDateCN,
  formatDateTimeCN,
  isMemeAfter,
  parseMemeDate,
} from '../lib/date';
import { countCatchupSteps, countTopicSteps } from '../lib/digest';
import { EmptyState, Marquee } from './Bits';
import { MemeCard } from './MemeCard';
import { TopicRow } from './TopicList';
import { Icon } from './Icons';

interface DigestViewProps {
  snapshot: Snapshot;
  baseline: Date;
  onChangeBaseline: () => void;
  onStartCatchup: () => void;
  onGoTab: (tab: Tab) => void;
  favoriteIds?: string[];
  onToggleFavorite?: (id: string) => void;
}

function SectionHead({
  kicker,
  title,
  sub,
  action,
}: {
  kicker: string;
  title: string;
  sub?: string;
  action?: ReactNode;
}) {
  return (
    <div className="section-head">
      <div>
        <span className="eyebrow">{kicker}</span>
        <h2>{title}</h2>
        {sub && <p>{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function DigestView({
  snapshot,
  baseline,
  onChangeBaseline,
  onStartCatchup,
  onGoTab,
  favoriteIds,
  onToggleFavorite,
}: DigestViewProps) {
  const now = new Date();
  const [pickedPlatform, setPickedPlatform] = useState<PlatformId | null>(null);

  const missedMemes = useMemo(
    () =>
      snapshot.memes
        .filter((m) => isMemeAfter(m, baseline, now))
        .sort((a, b) => parseMemeDate(b).getTime() - parseMemeDate(a).getTime() || b.heat - a.heat),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [snapshot, baseline],
  );

  const missedTopics = useMemo(
    () => (new Date(snapshot.generatedAt) > baseline ? snapshot.topics : []),
    [snapshot, baseline],
  );

  const days = daysBetween(baseline, now);
  const total = missedMemes.length + missedTopics.length;
  const catchupTotal = countCatchupSteps(missedMemes, missedTopics);
  const covered = new Set<string>();
  missedMemes.forEach((m) => m.platforms.forEach((p) => covered.add(p)));
  missedTopics.forEach((t) => covered.add(t.platform));

  const platformIds = LIVE_PLATFORMS.filter((p) => missedTopics.some((t) => t.platform === p.id)).map(
    (p) => p.id,
  );
  const activePlatform = pickedPlatform && platformIds.includes(pickedPlatform) ? pickedPlatform : platformIds[0];
  const activeTopics = missedTopics.filter((t) => t.platform === activePlatform).slice(0, 5);

  const marqueeWords = (missedMemes.length ? missedMemes : snapshot.memes).slice(0, 10).map((m) => m.title);

  return (
    <div className="view view--digest">
      <section className={`hero ${total === 0 ? 'hero--calm' : ''}`}>
        <div className="hero__copy">
          <span className="hero__kicker">WELCOME BACK · 欢迎回家</span>
          {total > 0 ? (
            <h1>
              你断网了 <em>{days === 0 ? '<1' : days}</em> 天，
              <br />
              互联网又整了 <em className="hero__num">{missedMemes.length}</em> 个新活。
            </h1>
          ) : (
            <h1>
              断网期间，
              <br />
              互联网<em className="hero__num">很安静</em>。
            </h1>
          )}
          <p className="hero__desc">
            {total > 0 ? (
              <>
                别慌，{missedTopics.length > 0 ? `还有 ${countTopicSteps(missedTopics)} 条热榜（每平台 TOP4）等着你。` : '今天的热榜很安静。'}
                按下面的顺序补，十分钟重新接上 5G 网。
              </>
            ) : (
              <>你错过的新梗和热榜都已经补完了。要么是互联网放假了，要么是你手速太快。去热梗库随便逛逛，或者等下一次放假再来。</>
            )}
          </p>
          <div className="hero__actions">
            {total > 0 ? (
              <button type="button" className="btn btn--primary btn--lg" onClick={onStartCatchup}>
                <Icon name="play" size={17} />
                一键补课 · {catchupTotal} 条
              </button>
            ) : (
              <button type="button" className="btn btn--primary btn--lg" onClick={() => onGoTab('memes')}>
                去热梗库逛逛
                <Icon name="arrowRight" size={18} />
              </button>
            )}
            <button type="button" className="btn btn--ghost" onClick={onChangeBaseline}>
              <Icon name="edit" size={16} />
              改断网起点
            </button>
          </div>
          <div className="hero__meta">
            <span>
              <Icon name="wifiOff" size={14} /> 断网起点 {formatDateCN(baseline)}
            </span>
            <span>
              <Icon name="clock" size={14} /> 数据更新于 {formatDateTimeCN(snapshot.generatedAt)}
            </span>
          </div>
        </div>

        <div className="hero__side">
          <div className="hero__stats">
            <div className="stat-tile stat-tile--ink">
              <span>错过新梗</span>
              <b>{missedMemes.length}</b>
              <i>个</i>
            </div>
            <div className="stat-tile stat-tile--coral">
              <span>热榜快照</span>
              <b>{missedTopics.length}</b>
              <i>条</i>
            </div>
            <div className="stat-tile stat-tile--paper">
              <span>涉及平台</span>
              <b>{covered.size}</b>
              <i>个</i>
            </div>
          </div>
          <div className="hero__sticker">10 分钟重新接上 5G 网</div>
          <div className="hero__doodle" aria-hidden="true">
            <svg viewBox="0 0 200 120" fill="none">
              <path d="M8 84C34 34 56 34 80 78C104 122 130 120 154 66C166 40 178 28 192 24" stroke="currentColor" strokeWidth="9" strokeLinecap="round" />
              <circle cx="164" cy="24" r="12" fill="#FF5C35" />
            </svg>
          </div>
        </div>
      </section>

      <Marquee words={marqueeWords} />

      <section className="section">
        <SectionHead
          kicker="NEW MEMES"
          title="断网期间的新梗"
          sub={
            missedMemes.length > 0
              ? `${missedMemes.length} 个新梗已按时间与热度排好，点卡片展开补课。`
              : '这期间没有新的热梗上榜。'
          }
          action={
            missedMemes.length > 0 ? (
              <button type="button" className="link-btn" onClick={() => onGoTab('memes')}>
                去热梗库看全部 <Icon name="arrowRight" size={16} />
              </button>
            ) : undefined
          }
        />
        {missedMemes.length > 0 ? (
          <>
            <div className="meme-grid">
              {missedMemes.slice(0, 6).map((m: Meme, i: number) => (
                <MemeCard
                  key={m.id}
                  meme={m}
                  featured={i === 0}
                  favorite={favoriteIds?.includes(m.id)}
                  onToggleFavorite={onToggleFavorite}
                />
              ))}
            </div>
            {missedMemes.length > 6 && (
              <div className="more-hint">
                还有 {missedMemes.length - 6} 个新梗没展开。
                <button type="button" className="link-btn" onClick={onStartCatchup}>
                  一键补课，一次刷完 <Icon name="arrowRight" size={16} />
                </button>
              </div>
            )}
          </>
        ) : (
          <EmptyState
            title="没有漏网的新梗"
            desc="断网期间的新梗已经全部补完，或者你刚刚才更新过断网起点。"
            action={
              <button type="button" className="btn btn--ghost" onClick={() => onGoTab('memes')}>
                去热梗库随便逛逛
              </button>
            }
          />
        )}
      </section>

      <section className="section">
        <SectionHead
          kicker="LIVE BOARD"
          title="各平台正在聊"
          sub="实时热榜快照，点一条直接跳去原平台看原帖。"
          action={
            <button type="button" className="link-btn" onClick={() => onGoTab('hot')}>
              全部平台热榜 <Icon name="arrowRight" size={16} />
            </button>
          }
        />
        {missedTopics.length > 0 && activePlatform ? (
          <div className="hot-preview">
            <div className="hot-tabs" role="tablist" aria-label="热榜平台">
              {platformIds.map((pid) => {
                const p = PLATFORM_MAP[pid];
                const count = missedTopics.filter((t) => t.platform === pid).length;
                return (
                  <button
                    key={pid}
                    type="button"
                    role="tab"
                    aria-selected={activePlatform === pid}
                    className={`hot-tab ${activePlatform === pid ? 'is-active' : ''}`}
                    style={{ ['--pcolor' as string]: p.color }}
                    onClick={() => setPickedPlatform(pid)}
                  >
                    <i style={{ backgroundColor: p.color }} />
                    {p.short}
                    <span>{count}</span>
                  </button>
                );
              })}
            </div>
            <div className="topic-list">
              {activeTopics.map((t: Topic) => (
                <TopicRow key={t.id} topic={t} />
              ))}
            </div>
          </div>
        ) : (
          <div className="calm-note">
            <span>今天的 {snapshot.topics.length} 条热榜已经补过，或者快照生成时间早于你的断网起点。</span>
            <button type="button" className="link-btn" onClick={() => onGoTab('hot')}>
              还是想看看热榜 <Icon name="arrowRight" size={16} />
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
