export type PlatformId =
  | 'weibo'
  | 'douyin'
  | 'bilibili'
  | 'xiaohongshu'
  | 'tieba'
  | 'baidu'
  | 'toutiao';

export type Period = 'week' | 'month' | 'quarter' | 'year';

export type Tab = 'digest' | 'memes' | 'hot' | 'me';

export type MemeCategory =
  | '年度榜单'
  | '情绪解药'
  | 'AI冲浪'
  | '抽象整活'
  | '打工人嘴替'
  | '影视综艺'
  | '方言上头'
  | '校园社交';

export interface Meme {
  id: string;
  title: string;
  aliases: string[];
  /** 走红或最近一次全网级上榜日期；precision=month 时只有年月可靠 */
  date: string;
  precision: 'day' | 'month';
  heat: number;
  category: MemeCategory;
  platforms: PlatformId[];
  summary: string;
  what: string;
  origin: string;
  example?: string;
  source: string;
}

export interface Topic {
  id: string;
  platform: PlatformId;
  rank: number;
  title: string;
  desc: string;
  hot: number | null;
  hotText: string;
  tag: string;
  url: string;
}

export interface Snapshot {
  schema: number;
  generatedAt: string;
  edition: string;
  memes: Meme[];
  topics: Topic[];
  meta: {
    sources?: Record<string, { ok: boolean; count: number; error?: string }>;
    liveCount?: number;
    memeCount?: number;
    platforms?: Record<string, string>;
  };
}

export interface PlatformMeta {
  id: PlatformId;
  name: string;
  short: string;
  color: string;
  soft: string;
  live: boolean;
}

export interface ReleaseAsset {
  name: string;
  url: string;
  size: number;
  contentType?: string;
}

export interface ReleaseInfo {
  version: string;
  tagName: string;
  name: string;
  notes: string;
  publishedAt: string;
  htmlUrl: string;
  assets: ReleaseAsset[];
}

export interface DesktopUpdateProgress {
  phase: 'checking' | 'downloading' | 'ready' | 'installing' | 'error';
  percent?: number;
  received?: number;
  total?: number;
  message?: string;
}

export interface DesktopBridge {
  isDesktop: true;
  platform: 'win32' | 'darwin' | 'linux' | string;
  version: string;
  openExternal: (url: string) => Promise<void>;
  checkUpdate: (
    owner: string,
    repo: string,
  ) => Promise<{ ok: boolean; release?: ReleaseInfo; error?: string; configured?: boolean }>;
  downloadUpdate: (url: string, fileName: string) => Promise<{ ok: boolean; filePath?: string; error?: string }>;
  installUpdate: (filePath: string) => Promise<{ ok: boolean; error?: string }>;
  onUpdateProgress: (cb: (p: DesktopUpdateProgress) => void) => () => void;
  revealData?: () => Promise<void>;
}

declare global {
  interface Window {
    bulang?: DesktopBridge;
  }
}
