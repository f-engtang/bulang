#!/usr/bin/env node
/** 构建前把 latest.json 复制成打包用的 snapshot.json */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const from = path.join(ROOT, 'apps/web/public/data/latest.json');
const to = path.join(ROOT, 'apps/web/src/data/snapshot.json');

try {
  const content = await fs.readFile(from, 'utf8');
  // 确认是合法 JSON 再写
  JSON.parse(content);
  await fs.mkdir(path.dirname(to), { recursive: true });
  await fs.writeFile(to, content, 'utf8');
  console.log('已同步 latest.json → src/data/snapshot.json');
} catch (err) {
  console.error('同步数据快照失败：', err.message || err);
  process.exit(1);
}
