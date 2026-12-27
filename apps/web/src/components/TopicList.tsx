import type { MouseEvent } from 'react';
import type { Topic } from '../types';
import { HOT_SUFFIX, formatCount } from '../lib/date';
import { PLATFORM_MAP, openExternal } from '../lib/platforms';
import { Icon } from './Icons';
import { PlatformBadge } from './Bits';

function handleJump(e: MouseEvent<HTMLAnchorElement>, url: string) {
  // 交给桌面端主进程/系统浏览器打开；保留 Ctrl/中键新标签页行为
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  e.preventDefault();
  void openExternal(url);
}

export function TopicRow({ topic, showPlatform = false }: { topic: Topic; showPlatform?: boolean }) {
  const p = PLATFORM_MAP[topic.platform];
  const hot = formatCount(topic.hot);
  return (
    <a
      className="topic-row"
      href={topic.url}
      target="_blank"
      rel="noreferrer noopener"
      onClick={(e) => handleJump(e, topic.url)}
    >
      <span className={`topic-row__rank ${topic.rank <= 3 ? `is-top is-top-${topic.rank}` : ''}`}>
        {String(topic.rank).padStart(2, '0')}
      </span>
      <span className="topic-row__main">
        <span className="topic-row__title">
          {showPlatform && <PlatformBadge id={topic.platform} />}
          {topic.title}
          {topic.tag && <em className="topic-tag">{topic.tag}</em>}
        </span>
        {topic.desc && <span className="topic-row__desc">{topic.desc}</span>}
      </span>
      <span className="topic-row__hot">
        {hot && (
          <>
            <b>{hot}</b>
            <i>{HOT_SUFFIX[topic.platform]}</i>
          </>
        )}
      </span>
      <span className="topic-row__go" style={{ backgroundColor: p.soft, color: p.color }} title={`去${p.name}看`}>
        <Icon name="arrowUpRight" size={17} />
      </span>
    </a>
  );
}

export function TopicPodium({ topics }: { topics: Topic[] }) {
  return (
    <div className="podium">
      {topics.map((topic) => {
        const p = PLATFORM_MAP[topic.platform];
        const hot = formatCount(topic.hot);
        return (
          <a
            key={topic.id}
            className={`podium-card podium-card--${topic.rank}`}
            href={topic.url}
            target="_blank"
            rel="noreferrer noopener"
            onClick={(e) => handleJump(e, topic.url)}
            style={{ ['--pcolor' as string]: p.color }}
          >
            <div className="podium-card__top">
              <span className="podium-card__rank">NO.{topic.rank}</span>
              {topic.tag && <span className="podium-card__tag">{topic.tag}</span>}
            </div>
            <h3>{topic.title}</h3>
            {topic.desc && <p>{topic.desc}</p>}
            <div className="podium-card__foot">
              <span className="podium-card__hot">
                <Icon name="flame" size={15} />
                {hot} {HOT_SUFFIX[topic.platform]}
              </span>
              <span className="podium-card__go">
                去{p.short}看 <Icon name="arrowUpRight" size={15} />
              </span>
            </div>
          </a>
        );
      })}
    </div>
  );
}
