import {
  APP_VERSION,
  GITHUB_OWNER,
  GITHUB_REPO,
  isRepoConfigured,
  REPO_PLACEHOLDER_HINT,
} from '../config/app';
import type { ReleaseAsset, ReleaseInfo } from '../types';
import { isDesktop, isNativeApp } from './env';

export interface UpdateCheckResult {
  configured: boolean;
  currentVersion: string;
  latest?: ReleaseInfo;
  hasUpdate?: boolean;
  error?: string;
}

/** 只取主版本号数字段（1.2.3-beta.2 → [1,2,3]），预发布/构建后缀不参与主版本比较 */
export function normalizeVersion(v: string): number[] {
  const core = String(v || '')
    .trim()
    .replace(/^v/i, '')
    .split(/[+\-]/)[0];
  return core
    .split('.')
    .map((x) => parseInt(x, 10))
    .map((x) => (Number.isFinite(x) ? x : 0));
}

/** 是否为预发布 / 带构建后缀的版本 */
function isPrerelease(v: string): boolean {
  return /[+\-]/.test(String(v || '').trim().replace(/^v/i, ''));
}

/** 版本比较：大返回 1，小返回 -1，相等返回 0；同版本正式版高于预发布 */
export function compareVersions(a: string, b: string): number {
  const pa = normalizeVersion(a);
  const pb = normalizeVersion(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x > y) return 1;
    if (x < y) return -1;
  }
  const preA = isPrerelease(a);
  const preB = isPrerelease(b);
  if (preA && !preB) return -1;
  if (!preA && preB) return 1;
  return 0;
}

function normalizeRelease(raw: Record<string, unknown>): ReleaseInfo {
  const assetsRaw = Array.isArray(raw.assets) ? (raw.assets as Record<string, unknown>[]) : [];
  const assets: ReleaseAsset[] = assetsRaw
    .map((a) => ({
      name: String(a.name || ''),
      url: String(a.browser_download_url || ''),
      size: Number(a.size || 0),
      contentType: a.content_type ? String(a.content_type) : undefined,
    }))
    .filter((a) => a.name && a.url);
  const tag = String(raw.tag_name || raw.name || '');
  return {
    version: tag.replace(/^v/i, ''),
    tagName: tag,
    name: String(raw.name || tag),
    notes: String(raw.body || ''),
    publishedAt: String(raw.published_at || ''),
    htmlUrl: String(raw.html_url || ''),
    assets,
  };
}

const API_MIRRORS = ['https://gh-proxy.com'];
const DOWNLOAD_MIRRORS = ['https://ghproxy.net', 'https://gh-proxy.com'];

function apiCandidates(owner: string, repo: string): string[] {
  const origin = `https://api.github.com/repos/${owner}/${repo}/releases/latest`;
  return [origin, ...API_MIRRORS.map((m) => `${m}/${origin}`)];
}

function downloadCandidates(url: string): string[] {
  return [url, ...DOWNLOAD_MIRRORS.map((m) => `${m}/${url}`)];
}

/** 检查 GitHub Releases 最新版本。PC 端走主进程请求，避开渲染进程 CORS 限制 */
export async function checkForUpdate(): Promise<UpdateCheckResult> {
  const currentVersion = APP_VERSION;

  if (isDesktop() && window.bulang) {
    const res = await window.bulang.checkUpdate(GITHUB_OWNER, GITHUB_REPO);
    if (!res.ok) {
      return {
        configured: res.configured !== false,
        currentVersion,
        error: res.error || '检查更新失败',
      };
    }
    const latest = res.release;
    if (!latest) {
      return { configured: true, currentVersion, error: '未找到可用的发布版本' };
    }
    return {
      configured: true,
      currentVersion,
      latest,
      hasUpdate: compareVersions(latest.version, currentVersion) > 0,
    };
  }

  if (!isRepoConfigured()) {
    return { configured: false, currentVersion, error: REPO_PLACEHOLDER_HINT };
  }

  let lastError: unknown;
  for (const url of apiCandidates(GITHUB_OWNER, GITHUB_REPO)) {
    try {
      const res = await fetch(url, {
        headers: { Accept: 'application/vnd.github+json' },
        cache: 'no-store',
      });
      if (res.status === 404) {
        return {
          configured: true,
          currentVersion,
          error: '仓库里还没有 Release。先在 GitHub 创建一个以 v 开头的标签（例如 v1.0.0）触发自动构建。',
        };
      }
      if (res.status === 403) {
        return { configured: true, currentVersion, error: 'GitHub API 请求过于频繁，请稍后再试。' };
      }
      if (!res.ok) {
        lastError = new Error(`HTTP ${res.status}`);
        continue;
      }
      const latest = normalizeRelease((await res.json()) as Record<string, unknown>);
      if (!latest.tagName) {
        lastError = new Error('返回内容不是 Release 数据');
        continue;
      }
      return {
        configured: true,
        currentVersion,
        latest,
        hasUpdate: compareVersions(latest.version, currentVersion) > 0,
      };
    } catch (e) {
      lastError = e;
    }
  }
  return {
    configured: true,
    currentVersion,
    error: `网络异常，检查更新失败：${lastError instanceof Error ? lastError.message : String(lastError)}`,
  };
}

/** 按当前平台挑安装包 */
export function pickAsset(release: ReleaseInfo, kind: 'desktop' | 'android'): ReleaseAsset | undefined {
  const assets = release.assets || [];
  if (kind === 'android') {
    return assets.find((a) => /\.apk$/i.test(a.name));
  }
  const platform = window.bulang?.platform || 'win32';
  if (platform === 'darwin') return assets.find((a) => /\.(dmg|zip)$/i.test(a.name));
  if (platform === 'linux') return assets.find((a) => /\.(AppImage|deb)$/i.test(a.name));
  const exes = assets.filter((a) => /\.exe$/i.test(a.name));
  return exes.find((a) => /setup|installer/i.test(a.name)) || exes[0];
}

export function formatBytes(n: number): string {
  if (!n || n <= 0) return '';
  if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  if (n >= 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${n} B`;
}

/** 安卓端：下载 APK 并拉起系统安装器（需要“安装未知应用”权限） */
export async function installAndroidApk(asset: ReleaseAsset): Promise<{ ok: boolean; error?: string }> {
  if (!isNativeApp()) return { ok: false, error: '仅安卓客户端支持直接安装' };
  try {
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    const { FileOpener } = await import('@capacitor-community/file-opener');
    const stamp = Date.now();
    const candidates = downloadCandidates(asset.url);
    let filePath = '';
    let lastError: unknown;
    for (let i = 0; i < candidates.length; i++) {
      const url = candidates[i];
      try {
        const result = await Filesystem.downloadFile({
          url,
          path: `bulang-update-${stamp}-${i}.apk`,
          directory: Directory.Cache,
        });
        if (result.path) {
          filePath = result.path;
          break;
        }
        lastError = new Error('未返回文件路径');
      } catch (e) {
        lastError = e;
      }
    }
    if (!filePath) throw lastError || new Error('安装包下载失败');
    await FileOpener.open({
      filePath,
      contentType: 'application/vnd.android.package-archive',
      openWithDefault: true,
    });
    return { ok: true };
  } catch (e) {
    return {
      ok: false,
      error: `下载或打开安装包失败：${e instanceof Error ? e.message : String(e)}。也可以到 GitHub Releases 手动下载 APK。`,
    };
  }
}
