#!/usr/bin/env node
/**
 * 补浪数据采集器
 * 1. 抓取 6 个平台的实时热榜（官方公开接口，无需密钥）
 * 2. 合并人工校对的 2026 热梗库 data/memes.json
 * 3. 写出 apps/web/src/data/snapshot.json（打包进应用）与 apps/web/public/data/latest.json（热更新数据）
 *
 * 用法：node scripts/collect.mjs [--offline]
 *   --offline 仅重新打包种子数据，不请求网络
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OFFLINE = process.argv.includes('--offline');
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const LIMIT = 30;

const PLATFORM_NAMES = {
  weibo: '微博',
  douyin: '抖音',
  bilibili: '哔哩哔哩',
  xiaohongshu: '小红书',
  tieba: '百度贴吧',
  baidu: '百度',
  toutiao: '今日头条',
};

async function getJson(url, headers = {}) {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: 'application/json, text/plain, */*', ...headers },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function getText(url, headers = {}) {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml', ...headers },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

const searchUrl = {
  weibo: (q) => `https://s.weibo.com/weibo?q=${encodeURIComponent(`#${q}#`)}`,
  douyin: (q) => `https://www.douyin.com/search/${encodeURIComponent(q)}?type=general`,
  bilibili: (q) => `https://search.bilibili.com/all?keyword=${encodeURIComponent(q)}`,
  xiaohongshu: (q) => `https://www.xiaohongshu.com/search_result?keyword=${encodeURIComponent(q)}`,
  tieba: (q) => `https://tieba.baidu.com/f/search/res?ie=utf-8&qw=${encodeURIComponent(q)}`,
  baidu: (q) => `https://www.baidu.com/s?wd=${encodeURIComponent(q)}`,
  toutiao: (q) => `https://so.toutiao.com/search?keyword=${encodeURIComponent(q)}`,
};

const clean = (s) =>
  String(s ?? '')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

function makeTopic(platform, rank, raw) {
  const title = clean(raw.title);
  if (!title) return null;
  return {
    id: `${platform}-${rank}-${title.slice(0, 12)}`,
    platform,
    rank,
    title,
    desc: raw.desc ? clean(raw.desc).slice(0, 140) : '',
    hot: Number.isFinite(raw.hot) ? raw.hot : null,
    hotText: raw.hotText || '',
    tag: raw.tag || '',
    url: raw.url || searchUrl[platform](title),
  };
}

const collectors = {
  async weibo() {
    const j = await getJson('https://weibo.com/ajax/side/hotSearch', { Referer: 'https://weibo.com/' });
    const list = j?.data?.realtime || [];
    return list
      .filter((x) => x && x.word && !x.is_ad)
      .slice(0, LIMIT)
      .map((x, i) =>
        makeTopic('weibo', i + 1, {
          title: x.word,
          hot: x.num,
          hotText: x.num ? `${x.num} 热度` : '',
          tag: x.label_name || (x.is_new ? '新' : ''),
          url: searchUrl.weibo(x.word),
        }),
      );
  },

  async douyin() {
    const j = await getJson(
      'https://www.douyin.com/aweme/v1/web/hot/search/list/?device_platform=webapp&aid=6383&channel=channel_pc_web&detail_list=1',
      { Referer: 'https://www.douyin.com/' },
    );
    const list = j?.data?.word_list || [];
    return list.slice(0, LIMIT).map((x, i) =>
      makeTopic('douyin', i + 1, {
        title: x.word,
        hot: x.hot,
        hotText: x.hot ? `${x.hot} 热度` : '',
        tag: x.label === 3 ? '新' : x.label === 1 ? '热' : '',
        url: searchUrl.douyin(x.word),
      }),
    );
  },

  async bilibili() {
    const j = await getJson('https://api.bilibili.com/x/web-interface/popular?ps=30&pn=1', {
      Referer: 'https://www.bilibili.com/',
    });
    const list = j?.data?.list || [];
    return list.slice(0, LIMIT).map((x, i) =>
      makeTopic('bilibili', i + 1, {
        title: x.title,
        desc: x.owner?.name ? `UP主：${x.owner.name}` : '',
        hot: x.stat?.view,
        hotText: x.stat?.view ? `${x.stat.view} 播放` : '',
        tag: '热门视频',
        url: x.short_link_v2 || `https://www.bilibili.com/video/${x.bvid}`,
      }),
    );
  },

  async toutiao() {
    const j = await getJson('https://www.toutiao.com/hot-event/hot-board/?origin=toutiao_pc');
    const list = j?.data || [];
    return list.slice(0, LIMIT).map((x, i) => {
      // 头条热榜链接带跟踪参数，去掉 query 保留干净地址
      const url = String(x.Url || '').split('?')[0];
      return makeTopic('toutiao', i + 1, {
        title: x.Title,
        hot: Number(x.HotValue),
        hotText: x.HotValue ? `${x.HotValue} 热度` : '',
        tag: x.Label ? clean(x.Label) : '',
        url: url || searchUrl.toutiao(x.Title),
      });
    });
  },

  async tieba() {
    const j = await getJson('https://tieba.baidu.com/hottopic/browse/topicList');
    const list = j?.data?.bang_topic?.topic_list || [];
    return list.slice(0, LIMIT).map((x, i) =>
      makeTopic('tieba', i + 1, {
        title: x.topic_name,
        desc: x.topic_desc,
        hot: Number(x.discuss_num),
        hotText: x.discuss_num ? `${x.discuss_num} 讨论` : '',
        tag: '热议',
        url: String(x.topic_url || '').replace(/&amp;/g, '&') || searchUrl.tieba(x.topic_name),
      }),
    );
  },

  async baidu() {
    const html = await getText('https://top.baidu.com/board?tab=realtime');
    const m = html.match(/<!--s-data:(.*?)-->/s);
    if (!m) throw new Error('未找到百度热榜数据');
    const data = JSON.parse(m[1]);
    const list = data?.data?.cards?.[0]?.content || [];
    return list.slice(0, LIMIT).map((x, i) =>
      makeTopic('baidu', i + 1, {
        title: x.word || x.query,
        desc: x.desc,
        hot: Number(x.hotScore),
        hotText: x.hotScore ? `${x.hotScore} 热度` : '',
        tag: x.isTop ? '置顶' : x.hotTag === '1' ? '新' : '',
        url: x.url || x.rawUrl || searchUrl.baidu(x.word),
      }),
    );
  },
};

async function collectLive() {
  const results = {};
  const entries = Object.entries(collectors);
  const settled = await Promise.allSettled(entries.map(([, fn]) => fn()));
  const topics = [];
  const meta = {};
  settled.forEach((r, i) => {
    const [platform] = entries[i];
    if (r.status === 'fulfilled') {
      const items = (r.value || []).filter(Boolean);
      results[platform] = items;
      topics.push(...items);
      meta[platform] = { ok: true, count: items.length };
      console.log(`  ✓ ${PLATFORM_NAMES[platform]}  ${items.length} 条`);
    } else {
      meta[platform] = { ok: false, count: 0, error: String(r.reason?.message || r.reason) };
      console.warn(`  ✗ ${PLATFORM_NAMES[platform]}  ${r.reason?.message || r.reason}`);
    }
  });
  return { topics, meta };
}

function editionDate(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

async function main() {
  const memes = JSON.parse(await fs.readFile(path.join(ROOT, 'data/memes.json'), 'utf8'));
  memes.sort((a, b) => b.date.localeCompare(a.date) || b.heat - a.heat);

  const outLatest = path.join(ROOT, 'apps/web/public/data/latest.json');
  let topics = [];
  let meta = {};
  let generatedAt = new Date().toISOString();

  if (OFFLINE) {
    // 离线模式只重排热梗库，热榜与元信息继承上一次的 latest.json，绝不把热榜清空
    console.log('离线模式：跳过热榜抓取，沿用已有热榜，仅重排热梗库');
    try {
      const prev = JSON.parse(await fs.readFile(outLatest, 'utf8'));
      topics = prev.topics || [];
      meta = { ...(prev.meta?.sources || {}), offline: true };
      generatedAt = prev.generatedAt || generatedAt;
      console.log(`  继承 ${topics.length} 条热榜（${prev.generatedAt || '未知时间'}）`);
    } catch {
      console.warn('  没有找到历史 latest.json，热榜暂为空（联网运行 npm run collect 可补齐）');
    }
  } else {
    console.log('开始抓取实时热榜…');
    const live = await collectLive();
    topics = live.topics;
    meta = live.meta;

    // 若线上抓取全部失败，保留上一次的 topics，避免把空热榜写进应用
    if (topics.length === 0) {
      try {
        const prev = JSON.parse(await fs.readFile(outLatest, 'utf8'));
        topics = prev.topics || [];
        generatedAt = prev.generatedAt || generatedAt;
        meta = { ...(prev.meta?.sources || {}), fallback: true };
        console.warn('所有平台抓取失败，沿用上一次快照的热榜数据');
      } catch {
        console.warn('所有平台抓取失败，且没有历史快照');
      }
    }
  }

  const payload = {
    schema: 1,
    generatedAt,
    edition: editionDate(new Date(generatedAt)),
    memes,
    topics,
    meta: {
      sources: meta,
      liveCount: topics.length,
      memeCount: memes.length,
      platforms: PLATFORM_NAMES,
    },
  };

  // 只写一份权威数据文件 latest.json；打包进应用的 src/data/snapshot.json 由构建前脚本同步生成，
  // 避免定时提交把两份 160KB 内容重复写进 git 历史（约占双倍体积）。
  const json = JSON.stringify(payload, null, 2) + '\n';
  await fs.mkdir(path.dirname(outLatest), { recursive: true });
  await fs.writeFile(outLatest, json, 'utf8');
  console.log(`完成：${memes.length} 条热梗，${topics.length} 条实时热榜，版本 ${payload.edition}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
