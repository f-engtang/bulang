import { useMemo, useState } from 'react';
import type { PlatformId, Snapshot } from '../types';
import { LIVE_PLATFORMS, PLATFORM_MAP } from '../lib/platforms';
import { formatDateTimeCN, isFresh } from '../lib/date';
import { EmptyState } from './Bits';
import { TopicPodium, TopicRow } from './TopicList';
import { Icon } from './Icons';

interface HotViewProps {
  snapshot: Snapshot;
  onRefresh?: () => void;
  refreshing?: boolean;
}

export function HotView({ snapshot, onRefresh, refreshing }: HotViewProps) {
  const available = useMemo(
    () => LIVE_PLATFORMS.filter((p) => snapshot.topics.some((t) => t.platform === p.id)),
    [snapshot],
  );
  const [picked, setPicked] = useState<PlatformId | null>(null);
  const activeId = picked && available.some((p) => p.id === picked) ? picked : available[0]?.id;
  const active = activeId ? PLATFORM_MAP[activeId] : null;
  const topics = useMemo(
    () =>
      activeId
        ? snapshot.topics.filter((t) => t.platform === activeId).sort((a, b) => a.rank - b.rank)
        : [],
    [snapshot, activeId],
  );

  const fresh = isFresh(snapshot.generatedAt);
  const top3 = topics.slice(0, 3);
  const rest = topics.slice(3);

  return (
    <div className="view view--hot">
      <header className="page-head">
        <div>
          <span className="eyebrow">LIVE BOARD · 平台热榜</span>
          <h1>六个平台，现在都在聊什么。</h1>
          <p>
            热榜来自各平台公开接口，采集后打包成快照。按平台切换，点任意一条直接跳去原平台看原帖，不用再一个个 App 翻。
          </p>
        </div>
        <div className="page-head__stamp page-head__stamp--blue" aria-hidden="true">
          <span>{snapshot.topics.length}</span>
          <b>条实时热榜</b>
          <i>WEIBO · DOUYIN · BILI · TIEBA · BAIDU · TOUTIAO</i>
        </div>
      </header>

      {!fresh && (
        <div className="notice notice--warn">
          <Icon name="clock" size={18} />
          <span>
            这份热榜快照生成于 {formatDateTimeCN(snapshot.generatedAt)}，可能已经不是最新。{onRefresh ? '点右侧按钮拉取最新数据。' : '以平台实时页面为准。'}
          </span>
          {onRefresh && (
            <button type="button" className="btn btn--sm btn--primary" onClick={onRefresh} disabled={refreshing}>
              <Icon name="refresh" size={15} className={refreshing ? 'spin' : ''} />
              {refreshing ? '刷新中…' : '刷新热榜'}
            </button>
          )}
        </div>
      )}

      {available.length === 0 ? (
        <EmptyState
          title="还没有热榜数据"
          desc="可能是采集时平台接口暂时不可用。稍后刷新，或者去热梗库先补补课。"
          action={
            onRefresh ? (
              <button type="button" className="btn btn--primary" onClick={onRefresh} disabled={refreshing}>
                <Icon name="refresh" size={16} /> 重新拉取
              </button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="hot-platforms" role="tablist" aria-label="选择平台热榜">
            {LIVE_PLATFORMS.map((p) => {
              const count = snapshot.topics.filter((t) => t.platform === p.id).length;
              const disabled = count === 0;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={activeId === p.id}
                  disabled={disabled}
                  className={`hot-platform ${activeId === p.id ? 'is-active' : ''}`}
                  style={{ ['--pcolor' as string]: p.color, ['--psoft' as string]: p.soft }}
                  onClick={() => setPicked(p.id)}
                >
                  <i style={{ backgroundColor: p.color }} />
                  <span className="hot-platform__name">{p.name}</span>
                  <span className="hot-platform__count">{disabled ? '暂缺' : `${count} 条`}</span>
                </button>
              );
            })}
          </div>

          {active && (
            <div className="hot-board" style={{ ['--pcolor' as string]: active.color, ['--psoft' as string]: active.soft }}>
              <div className="hot-board__head">
                <div>
                  <h2>
                    <i style={{ backgroundColor: active.color }} />
                    {active.name}热榜
                  </h2>
                  <p>
                    共 {topics.length} 条 · 快照时间 {formatDateTimeCN(snapshot.generatedAt)} · 点任意一条跳转{active.name}
                  </p>
                </div>
                <span className="hot-board__hint">
                  <Icon name="external" size={15} /> 跳转到原平台
                </span>
              </div>

              <TopicPodium topics={top3} />

              <div className="topic-list topic-list--board">
                {rest.map((t) => (
                  <TopicRow key={t.id} topic={t} />
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <p className="view-footnote">
        热榜为公开榜单快照，排序与热度值归各平台所有；标题与链接以平台实时页面为准。若某条打不开，通常是平台侧限流或内容已下架。
      </p>
    </div>
  );
}
