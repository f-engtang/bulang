import { useEffect, useState } from 'react';
import type { DesktopUpdateProgress, ReleaseAsset } from '../types';
import { APP_VERSION, RELEASES_URL } from '../config/app';
import { isDesktop, isNativeApp } from '../lib/env';
import { openExternal } from '../lib/platforms';
import {
  checkForUpdate,
  formatBytes,
  installAndroidApk,
  pickAsset,
  type UpdateCheckResult,
} from '../lib/updater';
import { formatDateCN } from '../lib/date';
import { Icon } from './Icons';

type Phase = 'idle' | 'checking' | 'latest' | 'available' | 'downloading' | 'ready' | 'installing' | 'done' | 'error';

export function UpdatePanel() {
  const [phase, setPhase] = useState<Phase>('idle');
  const [result, setResult] = useState<UpdateCheckResult | null>(null);
  const [asset, setAsset] = useState<ReleaseAsset | null>(null);
  const [progress, setProgress] = useState<DesktopUpdateProgress | null>(null);
  const [filePath, setFilePath] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  const desktop = isDesktop();
  const android = isNativeApp();

  useEffect(() => {
    if (!desktop || !window.bulang) return;
    return window.bulang.onUpdateProgress((p) => setProgress(p));
  }, [desktop]);

  const check = async () => {
    setPhase('checking');
    setMessage('');
    setProgress(null);
    setFilePath(null);
    const r = await checkForUpdate();
    setResult(r);
    if (!r.configured) {
      setPhase('error');
      setMessage(r.error || '尚未配置更新仓库');
      return;
    }
    if (r.error || !r.latest) {
      setPhase('error');
      setMessage(r.error || '检查更新失败');
      return;
    }
    const a = pickAsset(r.latest, desktop ? 'desktop' : 'android');
    setAsset(a || null);
    setPhase(r.hasUpdate ? 'available' : 'latest');
  };

  const startUpdate = async () => {
    if (!asset) {
      setPhase('error');
      setMessage(
        desktop
          ? '这个 Release 里没有找到 Windows 安装包（.exe），请到 GitHub Releases 手动下载。'
          : '这个 Release 里没有找到安卓安装包（.apk），请到 GitHub Releases 手动下载。',
      );
      return;
    }
    if (desktop && window.bulang) {
      setPhase('downloading');
      setProgress({ phase: 'downloading', percent: 0 });
      const res = await window.bulang.downloadUpdate(asset.url, asset.name);
      if (!res.ok || !res.filePath) {
        setPhase('error');
        setMessage(res.error || '安装包下载失败');
        return;
      }
      setFilePath(res.filePath);
      setPhase('ready');
      return;
    }
    if (android) {
      setPhase('installing');
      const res = await installAndroidApk(asset);
      if (!res.ok) {
        setPhase('error');
        setMessage(res.error || '安装失败');
        return;
      }
      setPhase('done');
      setMessage('已下载 APK 并打开系统安装器。按提示完成安装；首次更新需要允许「安装未知应用」。');
      return;
    }
    void openExternal(RELEASES_URL);
  };

  const installDesktop = async () => {
    if (!desktop || !window.bulang || !filePath) return;
    setPhase('installing');
    const res = await window.bulang.installUpdate(filePath);
    if (!res.ok) {
      setPhase('error');
      setMessage(res.error || '启动安装程序失败');
    }
  };

  const pct =
    progress?.percent ??
    (progress?.total && progress?.received ? Math.round((progress.received / progress.total) * 100) : 0);

  return (
    <div className="update-panel">
      <div className="update-panel__head">
        <div className="update-panel__title">
          <span className="round-icon">
            <Icon name="download" size={20} />
          </span>
          <div>
            <h3>应用更新</h3>
            <p>从 GitHub Releases 获取新版本，应用内一键下载安装。</p>
          </div>
        </div>
        <span className="version-pill">当前 v{APP_VERSION}</span>
      </div>

      {phase === 'idle' && (
        <div className="update-panel__body">
          <p className="update-panel__hint">
            {desktop
              ? '检查到新版本后，会在应用内下载安装包，下载完成后点击「重启并安装」即可，无需手动找文件。'
              : '检查到新版本后，会在应用内下载 APK 并唤起系统安装器，无需自己找下载目录。'}
          </p>
          <button type="button" className="btn btn--primary" onClick={() => void check()}>
            <Icon name="refresh" size={16} />
            检查更新
          </button>
        </div>
      )}

      {phase === 'checking' && (
        <div className="update-panel__body update-panel__body--row">
          <span className="spinner" />
          <span>正在检查更新…</span>
        </div>
      )}

      {phase === 'latest' && result?.latest && (
        <div className="update-panel__body">
          <div className="update-ok">
            <Icon name="check" size={18} />
            <div>
              <b>已是最新版本 v{APP_VERSION}</b>
              <span>
                最新 Release：{result.latest.tagName}
                {result.latest.publishedAt ? ` · ${formatDateCN(result.latest.publishedAt)} 发布` : ''}
              </span>
            </div>
          </div>
          <div className="update-panel__actions">
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => void check()}>
              重新检查
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => void openExternal(result.latest!.htmlUrl || RELEASES_URL)}
            >
              查看 Release <Icon name="arrowUpRight" size={14} />
            </button>
          </div>
        </div>
      )}

      {phase === 'available' && result?.latest && (
        <div className="update-panel__body">
          <div className="update-found">
            <div>
              <span className="eyebrow">NEW VERSION</span>
              <h4>
                发现新版本 <em>v{result.latest.version}</em>
              </h4>
              <p>
                当前 v{APP_VERSION}
                {result.latest.publishedAt ? ` · ${formatDateCN(result.latest.publishedAt)} 发布` : ''}
              </p>
            </div>
            {asset && (
              <div className="update-asset">
                <b>{asset.name}</b>
                <span>{formatBytes(asset.size)}</span>
              </div>
            )}
          </div>
          {result.latest.notes && (
            <div className="release-notes">
              <span>更新说明</span>
              <div>{result.latest.notes}</div>
            </div>
          )}
          {!asset && (
            <p className="form-error">这个 Release 里没有找到适合当前客户端的安装包，请到 GitHub Releases 手动下载。</p>
          )}
          <div className="update-panel__actions">
            <button type="button" className="btn btn--primary" onClick={() => void startUpdate()} disabled={!asset}>
              <Icon name="download" size={16} />
              {desktop ? '下载更新' : '下载 APK 并安装'}
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => void openExternal(result.latest!.htmlUrl || RELEASES_URL)}
            >
              到 GitHub 下载
            </button>
          </div>
        </div>
      )}

      {phase === 'downloading' && (
        <div className="update-panel__body">
          <div className="update-progress">
            <div className="update-progress__label">
              <span>正在下载安装包…</span>
              <b>{pct}%</b>
            </div>
            <div className="update-progress__track">
              <i style={{ width: `${Math.max(2, pct)}%` }} />
            </div>
            {progress?.total ? (
              <p>
                {formatBytes(progress.received || 0)} / {formatBytes(progress.total)}
              </p>
            ) : (
              <p>安装包较大，请保持网络畅通。</p>
            )}
          </div>
        </div>
      )}

      {phase === 'ready' && (
        <div className="update-panel__body">
          <div className="update-ok">
            <Icon name="check" size={18} />
            <div>
              <b>安装包已下载完成</b>
              <span>点击「重启并安装」，应用会退出并自动启动安装程序。</span>
            </div>
          </div>
          <div className="update-panel__actions">
            <button type="button" className="btn btn--primary" onClick={() => void installDesktop()}>
              <Icon name="refresh" size={16} />
              重启并安装
            </button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setPhase('available')}>
              稍后再说
            </button>
          </div>
        </div>
      )}

      {phase === 'installing' && (
        <div className="update-panel__body update-panel__body--row">
          <span className="spinner" />
          <span>{android ? '正在下载 APK 并打开系统安装器…' : '正在启动安装程序，应用即将退出…'}</span>
        </div>
      )}

      {phase === 'done' && (
        <div className="update-panel__body">
          <div className="update-ok">
            <Icon name="check" size={18} />
            <div>
              <b>安装器已打开</b>
              <span>{message}</span>
            </div>
          </div>
          <div className="update-panel__actions">
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => void check()}>
              重新检查
            </button>
          </div>
        </div>
      )}

      {phase === 'error' && (
        <div className="update-panel__body">
          <div className="update-error">
            <Icon name="info" size={18} />
            <span>{message}</span>
          </div>
          <div className="update-panel__actions">
            <button type="button" className="btn btn--primary btn--sm" onClick={() => void check()}>
              重试
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => void openExternal(RELEASES_URL)}
            >
              去 GitHub Releases <Icon name="arrowUpRight" size={14} />
            </button>
          </div>
        </div>
      )}

      <div className="update-panel__foot">
        <span>更新源：GitHub Releases</span>
        <span>{desktop ? 'Windows 安装包（.exe）' : 'Android 安装包（.apk）'}</span>
      </div>
    </div>
  );
}
