import type { Period, PlatformId, PlatformMeta } from '../types';

export const PLATFORMS: PlatformMeta[] = [
  { id: 'weibo', name: '微博', short: '微博', color: '#E6162D', soft: '#FFE7E9', live: true },
  { id: 'douyin', name: '抖音', short: '抖音', color: '#111111', soft: '#EFEFEA', live: true },
  { id: 'bilibili', name: '哔哩哔哩', short: 'B站', color: '#00A1D6', soft: '#E3F6FD', live: true },
  { id: 'xiaohongshu', name: '小红书', short: '小红书', color: '#FF2442', soft: '#FFE8EC', live: false },
  { id: 'tieba', name: '百度贴吧', short: '贴吧', color: '#3385FF', soft: '#E7F0FF', live: true },
  { id: 'baidu', name: '百度', short: '百度', color: '#2932E1', soft: '#E8E9FF', live: true },
  { id: 'toutiao', name: '今日头条', short: '头条', color: '#F04142', soft: '#FFEBEB', live: true },
];

export const PLATFORM_MAP: Record<PlatformId, PlatformMeta> = PLATFORMS.reduce(
  (acc, p) => {
    acc[p.id] = p;
    return acc;
  },
  {} as Record<PlatformId, PlatformMeta>,
);

export const LIVE_PLATFORMS = PLATFORMS.filter((p) => p.live);

/** 平台内搜索/话题页地址：热梗没有唯一落地页时，跳到该平台搜这个词 */
export function searchUrl(platform: PlatformId, keyword: string): string {
  const q = encodeURIComponent(keyword);
  switch (platform) {
    case 'weibo':
      return `https://s.weibo.com/weibo?q=${encodeURIComponent(`#${keyword}#`)}`;
    case 'douyin':
      return `https://www.douyin.com/search/${q}?type=general`;
    case 'bilibili':
      return `https://search.bilibili.com/all?keyword=${q}`;
    case 'xiaohongshu':
      return `https://www.xiaohongshu.com/search_result?keyword=${q}`;
    case 'tieba':
      return `https://tieba.baidu.com/f/search/res?ie=utf-8&qw=${q}`;
    case 'baidu':
      return `https://www.baidu.com/s?wd=${q}`;
    case 'toutiao':
      return `https://so.toutiao.com/search?keyword=${q}`;
  }
}

/** 只放行 http(s) 外链；远端热榜 URL 可能含 javascript:/file: 等危险协议 */
export function safeExternalUrl(url: string): string {
  try {
    const u = new URL(String(url || ''));
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : '';
  } catch {
    return '';
  }
}

/** 统一外跳：只接受 http(s)，PC 端交给主进程用系统浏览器打开，其余用新窗口 */
export async function openExternal(url: string): Promise<void> {
  const safe = safeExternalUrl(url);
  if (!safe) return;
  if (window.bulang?.openExternal) {
    await window.bulang.openExternal(safe);
    return;
  }
  window.open(safe, '_blank', 'noopener,noreferrer');
}

export const PERIODS: { id: Period; label: string; hint: string }[] = [
  { id: 'week', label: '本周', hint: '近 7 天' },
  { id: 'month', label: '本月', hint: '近 30 天' },
  { id: 'quarter', label: '本季', hint: '近 90 天' },
  { id: 'year', label: '今年', hint: '近 365 天' },
];

export const CATEGORY_STYLES: Record<string, { color: string; bg: string }> = {
  年度榜单: { color: '#141414', bg: '#FFD84D' },
  情绪解药: { color: '#0E5A3A', bg: '#C9F2DC' },
  AI冲浪: { color: '#1F3FD8', bg: '#DDE4FF' },
  抽象整活: { color: '#7A2E00', bg: '#FFD9C2' },
  打工人嘴替: { color: '#5B2A86', bg: '#EBDCFF' },
  影视综艺: { color: '#9B1B4B', bg: '#FFD9E7' },
  方言上头: { color: '#0B5C6B', bg: '#CDF1F5' },
  校园社交: { color: '#6B4E00', bg: '#FFF0B8' },
};
