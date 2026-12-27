import { useEffect, useState } from 'react';
import type { Snapshot, Tab } from '../types';
import type { AppState } from '../lib/storage';
import {
  APP_NAME,
  AUTHOR,
  GITHUB_URL,
  RELEASES_URL,
  isRepoConfigured,
} from '../config/app';
import { PLATFORM_MAP, openExternal, searchUrl } from '../lib/platforms';
import {
  daysBetween,
  dateInputToBaseline,
  formatDateCN,
  formatDateTimeCN,
  toDateInputValue,
} from '../lib/date';
import { clientLabel } from '../lib/env';
import { jumpKeyword } from './Bits';
import { CategoryChip, EmptyState } from './Bits';
import { Icon } from './Icons';
import { UpdatePanel } from './UpdatePanel';

interface MeViewProps {
  snapshot: Snapshot;
  state: AppState;
  baseline: Date;
  onChangeBaseline: (d: Date) => void;
  onResetBaselineToNow: () => void;
  onToggleFavorite: (id: string) => void;
  onRefreshData: () => void;
  refreshing: boolean;
  onGoTab: (tab: Tab) => void;
  onResetLocal: () => void;
}

export function MeView({
  snapshot,
  state,
  baseline,
  onChangeBaseline,
  onResetBaselineToNow,
  onToggleFavorite,
  onRefreshData,
  refreshing,
  onGoTab,
  onResetLocal,
}: MeViewProps) {
  const [dateValue, setDateValue] = useState(toDateInputValue(baseline));

  useEffect(() => {
    setDateValue(toDateInputValue(baseline));
  }, [baseline]);

  const favorites = snapshot.memes.filter((m) => state.favorites.includes(m.id));
  const days = daysBetween(baseline);
  const repoReady = isRepoConfigured();

  const saveBaseline = () => {
    const d = dateInputToBaseline(dateValue);
    if (d) onChangeBaseline(d);
  };

  return (
    <div className="view view--me">
      <header className="page-head">
        <div>
          <span className="eyebrow">MY DESK · 我的</span>
          <h1>你的补课档案。</h1>
          <p>断网起点、收藏的热梗、应用版本和更新，都在这里。所有记录只保存在这台设备上。</p>
        </div>
      </header>

      <section className="profile-card">
        <div className="profile-card__who">
          <div className="profile-avatar">浪</div>
          <div>
            <span className="eyebrow">住校生档案 · {clientLabel()}</span>
            <h2>
              已断网 <em>{days === 0 ? '<1' : days}</em> 天，补课 <em>{state.catchupCount}</em> 轮
            </h2>
            <p>
              断网起点 {formatDateCN(baseline)}
              {state.lastCompletedAt ? ` · 上次补完 ${formatDateTimeCN(state.lastCompletedAt)}` : ' · 还没有完成过一轮补课'}
            </p>
          </div>
        </div>
        <div className="profile-card__stats">
          <div>
            <b>{state.favorites.length}</b>
            <span>收藏</span>
          </div>
          <div>
            <b>{state.catchupCount}</b>
            <span>补课轮数</span>
          </div>
          <div>
            <b>{snapshot.memes.length}</b>
            <span>热梗库存</span>
          </div>
        </div>
      </section>

      <div className="me-grid">
        <section className="panel">
          <div className="panel__head">
            <h3>
              <span className="round-icon">
                <Icon name="wifiOff" size={19} />
              </span>
              断网起点
            </h3>
          </div>
          <p className="panel__desc">
            从这一天之后发生的新梗和热榜，都会算进「待补课」。如果你刚回校，可以点下面的按钮从此刻重新开始。
          </p>
          <div className="baseline-editor">
            <label>
              <span>上次断网日期</span>
              <input type="date" value={dateValue} max={toDateInputValue(new Date())} onChange={(e) => setDateValue(e.target.value)} />
            </label>
            <button type="button" className="btn btn--primary btn--sm" onClick={saveBaseline}>
              保存
            </button>
          </div>
          <div className="panel__actions">
            <button type="button" className="btn btn--ghost btn--sm" onClick={onResetBaselineToNow}>
              <Icon name="refresh" size={15} />
              我现在回校了，从此刻重新开始
            </button>
            <button type="button" className="link-btn" onClick={() => onGoTab('digest')}>
              去补课页看看 <Icon name="arrowRight" size={15} />
            </button>
          </div>
        </section>

        <section className="panel">
          <div className="panel__head">
            <h3>
              <span className="round-icon">
                <Icon name="info" size={19} />
              </span>
              关于 {APP_NAME}
            </h3>
            <span className="version-pill">v{__APP_VERSION__}</span>
          </div>
          <p className="panel__desc">
            {APP_NAME}是一个给住校生用的「冲浪补课站」：把每周、每月、每季、每年的网络热梗，和微博、抖音、B站、贴吧、百度、头条的实时热榜收在一起，回家十分钟补齐在校期间错过的热闹。
          </p>
          <dl className="info-list">
            <div>
              <dt>版本号</dt>
              <dd>v{__APP_VERSION__}</dd>
            </div>
            <div>
              <dt>作者</dt>
              <dd>{AUTHOR}</dd>
            </div>
            <div>
              <dt>GitHub</dt>
              <dd>
                <button type="button" className="link-btn" onClick={() => void openExternal(GITHUB_URL)}>
                  {GITHUB_URL.replace(/^https?:\/\//, '')}
                  <Icon name="arrowUpRight" size={14} />
                </button>
              </dd>
            </div>
            <div>
              <dt>客户端</dt>
              <dd>{clientLabel()}</dd>
            </div>
          </dl>
          <p className="panel__fine">
            热榜来自各平台公开接口，热梗解释综合公开报道与百科资料，仅供学习交流；跳转后内容版权归原平台及原作者所有。
          </p>
        </section>

        <div className="me-grid__full">
          <UpdatePanel />
        </div>

        <section className="panel me-grid__full">
          <div className="panel__head">
            <h3>
              <span className="round-icon">
                <Icon name="refresh" size={19} />
              </span>
              数据快照
            </h3>
            <span className="version-pill">数据版 {snapshot.edition}</span>
          </div>
          <p className="panel__desc">
            当前数据包含 {snapshot.memes.length} 个热梗、{snapshot.topics.length} 条平台热榜，生成于{' '}
            {formatDateTimeCN(snapshot.generatedAt)}。
            {!repoReady && ' 上传到 GitHub 并开启 Actions 后，可在这里拉取云端最新数据。'}
          </p>
          <div className="panel__actions">
            <button type="button" className="btn btn--primary btn--sm" onClick={onRefreshData} disabled={refreshing}>
              <Icon name="refresh" size={15} className={refreshing ? 'spin' : ''} />
              {refreshing ? '正在拉取…' : '刷新热梗与热榜'}
            </button>
            <button type="button" className="link-btn" onClick={() => void openExternal(RELEASES_URL)}>
              查看历史版本 <Icon name="arrowUpRight" size={14} />
            </button>
          </div>
        </section>

        <section className="panel me-grid__full">
          <div className="panel__head">
            <h3>
              <span className="round-icon">
                <Icon name="heart" size={19} />
              </span>
              我的收藏
            </h3>
            <span className="version-pill">{favorites.length} 个</span>
          </div>
          {favorites.length === 0 ? (
            <EmptyState
              title="还没有收藏"
              desc="在热梗库或补课页点卡片右上角的心心，收藏会出现在这里，方便回校前再看一眼。"
              action={
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => onGoTab('memes')}>
                  去热梗库逛逛
                </button>
              }
            />
          ) : (
            <div className="fav-list">
              {favorites.map((m) => {
                const first = PLATFORM_MAP[m.platforms[0]];
                if (!first) return null;
                return (
                  <div key={m.id} className="fav-item">
                    <div className="fav-item__main">
                      <div className="fav-item__meta">
                        <CategoryChip category={m.category} />
                      </div>
                      <b>{m.title}</b>
                      <p>{m.summary}</p>
                    </div>
                    <div className="fav-item__actions">
                      <button
                        type="button"
                        className="jump-btn"
                        style={{ ['--pcolor' as string]: first.color, ['--psoft' as string]: first.soft }}
                        onClick={() => void openExternal(searchUrl(first.id, jumpKeyword(m)))}
                      >
                        去{first.short}看 <Icon name="arrowUpRight" size={14} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => onToggleFavorite(m.id)}
                        aria-label={`取消收藏 ${m.title}`}
                        title="取消收藏"
                      >
                        <Icon name="trash" size={17} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <div className="reset-local">
        <button
          type="button"
          className="link-btn link-btn--danger"
          onClick={() => {
            if (window.confirm('确定重置本机记录吗？断网起点、收藏和补课轮数都会清空，并重新显示引导。')) {
              onResetLocal();
            }
          }}
        >
          <Icon name="trash" size={14} /> 重置本机记录
        </button>
        <span>不会影响云端数据和 GitHub 仓库。</span>
      </div>
    </div>
  );
}
