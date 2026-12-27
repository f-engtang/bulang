import type { Meme, Snapshot, Topic } from '../types';
import { LIVE_PLATFORMS } from './platforms';
import { isMemeAfter, parseMemeDate } from './date';

export const TOPICS_PER_PLATFORM = 4;

export function getMissedMemes(snapshot: Snapshot, baseline: Date, now = new Date()): Meme[] {
  return snapshot.memes
    .filter((m) => isMemeAfter(m, baseline, now))
    .sort((a, b) => parseMemeDate(b).getTime() - parseMemeDate(a).getTime() || b.heat - a.heat);
}

export function getMissedTopics(snapshot: Snapshot, baseline: Date): Topic[] {
  return new Date(snapshot.generatedAt) > baseline ? snapshot.topics : [];
}

/** 一键补课时实际会刷的热榜条数：每个平台只取前 TOPICS_PER_PLATFORM 条 */
export function countTopicSteps(topics: Topic[]): number {
  let n = 0;
  for (const p of LIVE_PLATFORMS) {
    n += Math.min(TOPICS_PER_PLATFORM, topics.filter((t) => t.platform === p.id).length);
  }
  return n;
}

/** 一键补课会过多少条：全部错过的热梗 + 每个平台热榜前 4 条 */
export function countCatchupSteps(memes: Meme[], topics: Topic[]): number {
  return memes.length + countTopicSteps(topics);
}
