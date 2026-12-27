import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Tab } from './types';
import type { Snapshot } from './types';
import { getInitialSnapshot, fetchLatestData } from './lib/data';
import { loadState, saveState, type AppState } from './lib/storage';
import { addDays, daysBetween, formatDateCN, startOfDay } from './lib/date';
import { countCatchupSteps, getMissedMemes, getMissedTopics } from './lib/digest';
import { clientKind, isWeb } from './lib/env';
import { openExternal } from './lib/platforms';
import {
  APP_NAME,
  APP_VERSION,
  AUTHOR,
  GITHUB_URL,
  RELEASES_URL,
  isRepoConfigured,
} from './config/app';
import { Logo } from './components/Logo';
import { Icon, type IconName } from './components/Icons';
import { DataBadge } from './components/Bits';
import { Onboarding } from './components/Onboarding';
import { DigestView } from './components/DigestView';
import { MemesView } from './components/MemesView';
import { HotView } from './components/HotView';
import { MeView } from './components/MeView';
import { CatchupMode } from './components/CatchupMode';
import { BaselineDialog } from './components/BaselineDialog';
import { StarDialog } from './components/StarDialog';

const STAR_PROMPT_INTERVAL_MS = 14 * 24 * 60 * 60 * 1000;

const DEFAULT_STATE: AppState = {
  baselineAt: null,
  onboardingDone: false,
  favorites: [],
  catchupCount: 0,
  lastCompletedAt: null,
  starPromptAt: null,
  starred: false,
};

const TAB_META: Record<Tab, { title: string; sub: string }> = {
  digest: { title: '补课', sub: '回家第一站' },
  memes: { title: '热梗库', sub: '周 · 月 · 季 · 年' },
  hot: { title: '平台热榜', sub: '六个平台实时快照' },
  me: { title: '我的', sub: '档案 · 收藏 · 更新' },
};

function endOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

export default function App() {
  const web = isWeb();
  const kind = clientKind();
  const [snapshot, setSnapshot] = useState<Snapshot>(getInitialSnapshot);
  const [state, setState] = useState<AppState>(loadState);
  const [tab, setTab] = useState<Tab>('digest');
  const [catchupOpen, setCatchupOpen] = useState(false);
  const [baselineDialogOpen, setBaselineDialogOpen] = useState(false);
  const [starPending, setStarPending] = useState(false);
  const [starOpen, setStarOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<{ id: number; text: string; tone: 'ok' | 'warn' } | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    if (web && tab === 'me') setTab('digest');
  }, [web, tab]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [tab]);

  const showToast = useCallback((text: string, tone: 'ok' | 'warn' = 'ok') => {
    setToast({ id: Date.now(), text, tone });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  // 启动后静默拉取最新数据；失败不打扰用户，继续用内置快照
  useEffect(() => {
    let alive = true;
    fetchLatestData()
      .then((d) => {
        if (!alive) return;
        setSnapshot((prev) => (new Date(d.generatedAt) > new Date(prev.generatedAt) ? d : prev));
      })
      .catch(() => {
        /* 离线或未配置仓库时静默回退到内置快照 */
      });
    return () => {
      alive = false;
    };
  }, []);

  const now = new Date();
  const baseline = useMemo(
    () => (state.baselineAt ? new Date(state.baselineAt) : endOfDay(addDays(startOfDay(now), -7))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.baselineAt],
  );
  const missedMemes = useMemo(() => getMissedMemes(snapshot, baseline, now), [snapshot, baseline]);
  const missedTopics = useMemo(() => getMissedTopics(snapshot, baseline), [snapshot, baseline]);
  const catchupCount = countCatchupSteps(missedMemes, missedTopics);
  const offlineDays = daysBetween(baseline, now);

  const navItems = useMemo(
    () =>
      [
        { id: 'digest' as Tab, label: '补课', icon: 'book' as IconName, desc: '回家先看这里', badge: catchupCount, appOnly: false },
        { id: 'memes' as Tab, label: '热梗库', icon: 'flame' as IconName, desc: '周 / 月 / 季 / 年', badge: 0, appOnly: false },
        { id: 'hot' as Tab, label: '平台热榜', icon: 'spark' as IconName, desc: '6 个平台实时', badge: 0, appOnly: false },
        { id: 'me' as Tab, label: '我的', icon: 'user' as IconName, desc: '收藏 · 更新', badge: 0, appOnly: true },
      ].filter((n) => !(web && n.appOnly)),
    [web, catchupCount],
  );

  const refreshData = async () => {
    setRefreshing(true);
    try {
      const d = await fetchLatestData();
      // 三个候选源存在 CDN 缓存延迟，先返回的可能更旧；只在确实更新时才替换，避免把新数据覆盖回旧快照
      setSnapshot((prev) => (new Date(d.generatedAt) > new Date(prev.generatedAt) ? d : prev));
      const newer = new Date(d.generatedAt) > new Date(snapshot.generatedAt);
      showToast(newer ? `已更新到 ${d.edition} 数据：${d.memes.length} 个梗、${d.topics.length} 条热榜` : '已经是最新数据');
    } catch (e) {
      showToast(e instanceof Error ? e.message : '刷新失败，请检查网络', 'warn');
    } finally {
      setRefreshing(false);
    }
  };

  const handleOnboardingDone = (d: Date) => {
    setState((s) => ({ ...s, baselineAt: d.toISOString(), onboardingDone: true }));
    const memes = getMissedMemes(snapshot, d, new Date());
    const topics = getMissedTopics(snapshot, d);
    if (countCatchupSteps(memes, topics) > 0) {
      setCatchupOpen(true);
    } else {
      showToast('已对表，这段时间没有错过的新内容');
    }
  };

  const handleCatchupComplete = () => {
    const doneAt = new Date();
    // 补完课顺手求个 Star：没点过、且距离上次弹出超过 14 天才问
    const promptStar =
      !state.starred &&
      isRepoConfigured() &&
      (!state.starPromptAt || doneAt.getTime() - new Date(state.starPromptAt).getTime() > STAR_PROMPT_INTERVAL_MS);
    setState((s) => ({
      ...s,
      baselineAt: doneAt.toISOString(),
      onboardingDone: true,
      catchupCount: s.catchupCount + 1,
      lastCompletedAt: doneAt.toISOString(),
      ...(promptStar ? { starPromptAt: doneAt.toISOString() } : {}),
    }));
    setCatchupOpen(false);
    setTab('digest');
    showToast(`补课完成！断网起点已更新为 ${formatDateCN(doneAt)}`);
    if (promptStar) setStarPending(true);
  };

  // 等补课报告收起、Toast 出现后再弹 Star 弹窗，避免两个浮层挤在一起
  useEffect(() => {
    if (!starPending) return;
    const timer = window.setTimeout(() => {
      setStarPending(false);
      setStarOpen(true);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [starPending]);

  const closeStarDialog = useCallback(
    (starred: boolean) => {
      setStarOpen(false);
      if (starred) {
        setState((s) => ({ ...s, starred: true }));
        showToast('感谢支持！欢迎常来 GitHub 逛逛');
      }
    },
    [showToast],
  );
  const handleStarred = useCallback(() => closeStarDialog(true), [closeStarDialog]);
  const handleStarLater = useCallback(() => closeStarDialog(false), [closeStarDialog]);

  const handleChangeBaseline = (d: Date) => {
    setState((s) => ({ ...s, baselineAt: d.toISOString(), onboardingDone: true }));
    setBaselineDialogOpen(false);
    showToast(`断网起点已改为 ${formatDateCN(d)}`);
  };

  const handleResetToNow = () => {
    const nowD = new Date();
    setState((s) => ({ ...s, baselineAt: nowD.toISOString(), onboardingDone: true }));
    showToast('已从此刻重新开始，下次回家再补新课');
  };

  const toggleFavorite = (id: string) => {
    setState((s) => ({
      ...s,
      favorites: s.favorites.includes(id) ? s.favorites.filter((x) => x !== id) : [...s.favorites, id],
    }));
  };

  const resetLocal = () => {
    try {
      localStorage.removeItem('bulang:state:v1');
      localStorage.removeItem('bulang:data-cache:v1');
    } catch {
      /* ignore */
    }
    setState({ ...DEFAULT_STATE });
    setCatchupOpen(false);
    setTab('digest');
    showToast('本机记录已重置');
  };

  const meta = TAB_META[tab];
  const repoReady = isRepoConfigured();

  return (
    <div className={`app app--${kind}`}>
      <aside className="sidebar">
        <button type="button" className="sidebar__brand-btn" onClick={() => setTab('digest')} aria-label="回到补课首页">
          <Logo />
        </button>
        <nav className="sidebar__nav" aria-label="主导航">
          {navItems.map((n) => (
            <button
              key={n.id}
              type="button"
              className={`nav-item ${tab === n.id ? 'is-active' : ''}`}
              onClick={() => setTab(n.id)}
              aria-current={tab === n.id ? 'page' : undefined}
            >
              <span className="nav-item__icon">
                <Icon name={n.icon} size={21} />
              </span>
              <span className="nav-item__text">
                <b>{n.label}</b>
                <small>{n.desc}</small>
              </span>
              {n.badge > 0 && <span className="nav-item__badge">{n.badge}</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar__spacer" />

        {web ? (
          <div className="sidebar__card sidebar__card--web">
            <span className="sidebar__card-kicker">网页版 · 精简模式</span>
            <p>只保留补课、热梗库、平台热榜。收藏、离线档案与一键更新在 PC / 安卓客户端。</p>
            <button type="button" className="link-btn" onClick={() => void openExternal(RELEASES_URL)}>
              下载客户端 <Icon name="arrowUpRight" size={15} />
            </button>
          </div>
        ) : (
          <div className="sidebar__card">
            <span className="sidebar__card-kicker">当前断网起点</span>
            <b className="sidebar__card-date">{formatDateCN(baseline)}</b>
            <p>已断网 {offlineDays === 0 ? '不到 1' : offlineDays} 天</p>
            <button type="button" className="link-btn" onClick={() => setTab('digest')}>
              去补课 <Icon name="arrowRight" size={15} />
            </button>
          </div>
        )}

        <div className="sidebar__foot">
          <span>v{APP_VERSION}</span>
          <span>·</span>
          <span>{AUTHOR}</span>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar__title">
            <b>{meta.title}</b>
            <span>{meta.sub}</span>
          </div>
          <div className="topbar__right">
            <span className="topbar__client">{web ? '网页版' : kind === 'desktop' ? 'PC 客户端' : '安卓客户端'}</span>
            <DataBadge generatedAt={snapshot.generatedAt} onRefresh={web ? undefined : refreshData} refreshing={refreshing} />
          </div>
        </header>

        <header className="mobile-head">
          <Logo compact />
          <DataBadge generatedAt={snapshot.generatedAt} />
        </header>

        <main className="content" key={tab}>
          {tab === 'digest' && (
            <DigestView
              snapshot={snapshot}
              baseline={baseline}
              onChangeBaseline={() => setBaselineDialogOpen(true)}
              onStartCatchup={() => catchupCount > 0 && setCatchupOpen(true)}
              onGoTab={setTab}
              favoriteIds={web ? undefined : state.favorites}
              onToggleFavorite={web ? undefined : toggleFavorite}
            />
          )}
          {tab === 'memes' && (
            <MemesView
              snapshot={snapshot}
              favoriteIds={web ? undefined : state.favorites}
              onToggleFavorite={web ? undefined : toggleFavorite}
            />
          )}
          {tab === 'hot' && (
            <HotView snapshot={snapshot} onRefresh={web ? undefined : refreshData} refreshing={refreshing} />
          )}
          {tab === 'me' && !web && (
            <MeView
              snapshot={snapshot}
              state={state}
              baseline={baseline}
              onChangeBaseline={handleChangeBaseline}
              onResetBaselineToNow={handleResetToNow}
              onToggleFavorite={toggleFavorite}
              onRefreshData={() => void refreshData()}
              refreshing={refreshing}
              onGoTab={setTab}
              onResetLocal={resetLocal}
            />
          )}
        </main>

        {web && (
          <footer className="web-footer">
            <div className="web-footer__top">
              <span>
                <b>{APP_NAME}</b> v{APP_VERSION} · 作者 {AUTHOR}
              </span>
              {repoReady ? (
                <button type="button" className="link-btn" onClick={() => void openExternal(GITHUB_URL)}>
                  <Icon name="github" size={16} /> {GITHUB_URL.replace(/^https?:\/\//, '')}
                  <Icon name="arrowUpRight" size={14} />
                </button>
              ) : (
                <span className="web-footer__muted">GitHub 仓库待配置（见 README）</span>
              )}
            </div>
            <p>
              网页版只保留补课、热梗库、平台热榜；收藏、离线档案与一键更新在 PC / 安卓客户端。热榜与热梗内容来自公开渠道，仅供学习交流。
            </p>
          </footer>
        )}
      </div>

      <nav className="bottom-nav" aria-label="底部导航">
        {navItems.map((n) => (
          <button
            key={n.id}
            type="button"
            className={`bottom-nav__item ${tab === n.id ? 'is-active' : ''}`}
            onClick={() => setTab(n.id)}
          >
            <span className="bottom-nav__icon">
              <Icon name={n.icon} size={21} />
              {n.badge > 0 && <i>{n.badge > 99 ? '99+' : n.badge}</i>}
            </span>
            <span>{n.label}</span>
          </button>
        ))}
      </nav>

      {!state.onboardingDone && <Onboarding snapshot={snapshot} onDone={handleOnboardingDone} />}

      {catchupOpen && catchupCount > 0 && (
        <CatchupMode
          memes={missedMemes}
          topics={missedTopics}
          onClose={() => setCatchupOpen(false)}
          onComplete={handleCatchupComplete}
        />
      )}

      {baselineDialogOpen && (
        <BaselineDialog
          baseline={baseline}
          onClose={() => setBaselineDialogOpen(false)}
          onSave={handleChangeBaseline}
        />
      )}

      {starOpen && <StarDialog onStarred={handleStarred} onLater={handleStarLater} />}

      {toast && (
        <div key={toast.id} className={`toast ${toast.tone === 'warn' ? 'toast--warn' : ''}`} role="status">
          <Icon name={toast.tone === 'warn' ? 'info' : 'check'} size={17} />
          {toast.text}
        </div>
      )}
    </div>
  );
}
