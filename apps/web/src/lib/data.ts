import bundled from '../data/snapshot.json';
import type { Snapshot } from '../types';
import { DATA_REMOTE_URLS, isRepoConfigured } from '../config/app';
import { isWeb } from './env';
import { isValidSnapshot, loadCachedSnapshot, saveCachedSnapshot } from './storage';

const bundledSnapshot = bundled as unknown as Snapshot;

/** 启动时用：内置快照 vs 本地缓存，取 generatedAt 更新的一份 */
export function getInitialSnapshot(): Snapshot {
  const cached = loadCachedSnapshot();
  if (cached && new Date(cached.generatedAt) > new Date(bundledSnapshot.generatedAt)) {
    return cached;
  }
  return bundledSnapshot;
}

async function fetchWithTimeout(url: string, ms = 12000): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { cache: 'no-store', signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 拉取最新数据：
 * - 网页端：同源 data/latest.json（随站点部署，由采集脚本 / Actions 更新）
 * - PC / 安卓：同时请求 jsDelivr / GitHub Pages / raw 三个源，谁先成功用谁（配置仓库后可用）
 */
export async function fetchLatestData(): Promise<Snapshot> {
  if (isWeb()) {
    const url = new URL(`data/latest.json?t=${Date.now()}`, document.baseURI).href;
    const res = await fetchWithTimeout(url);
    if (!res.ok) throw new Error(`数据请求失败（HTTP ${res.status}）`);
    const data: unknown = await res.json();
    if (!isValidSnapshot(data)) throw new Error('数据格式不正确');
    saveCachedSnapshot(data);
    return data;
  }

  if (!isRepoConfigured() || DATA_REMOTE_URLS.length === 0) {
    throw new Error('未配置 GitHub 仓库，暂时无法拉取云端数据');
  }

  const bust = Date.now();
  const tasks = DATA_REMOTE_URLS.map(async (base) => {
    const res = await fetchWithTimeout(`${base}?t=${bust}`, 9000);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: unknown = await res.json();
    if (!isValidSnapshot(data)) throw new Error('数据格式不正确');
    return data;
  });

  try {
    const data = await Promise.any(tasks);
    saveCachedSnapshot(data);
    return data;
  } catch {
    throw new Error('云端数据拉取失败，请检查网络后重试');
  }
}
