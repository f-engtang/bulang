#!/usr/bin/env node
/**
 * 同步三端版本号（发版前运行一次，或由 CI 在打 tag 时自动运行）
 * 用法：node scripts/set-version.mjs 1.2.0
 * 会更新：
 *   - 根 package.json
 *   - apps/web/package.json（构建时注入 __APP_VERSION__）
 *   - apps/desktop/package.json（electron-builder 用它生成安装包版本）
 *   - apps/android/app/build.gradle（versionName / versionCode，若已生成）
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raw = process.argv[2] || '';
const version = raw.replace(/^v/i, '').trim();

if (!/^\d+\.\d+\.\d+$/.test(version)) {
  console.error('用法：node scripts/set-version.mjs <版本号>，例如 1.2.0 或 v1.2.0');
  process.exit(1);
}

const [major, minor, patch] = version.split('.').map((n) => parseInt(n, 10));
const versionCode = major * 10000 + minor * 100 + patch;

function bumpJson(rel) {
  const file = path.join(root, rel);
  if (!fs.existsSync(file)) return false;
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  json.version = version;
  fs.writeFileSync(file, JSON.stringify(json, null, 2) + '\n', 'utf8');
  return true;
}

bumpJson('package.json');
bumpJson('apps/web/package.json');
bumpJson('apps/desktop/package.json');

const gradle = path.join(root, 'apps/android/app/build.gradle');
if (fs.existsSync(gradle)) {
  let text = fs.readFileSync(gradle, 'utf8');
  text = text.replace(/versionCode\s+\d+/, `versionCode ${versionCode}`);
  text = text.replace(/versionName\s+"[^"]*"/, `versionName "${version}"`);
  fs.writeFileSync(gradle, text, 'utf8');
  console.log(`已更新 apps/android/app/build.gradle：versionName ${version} / versionCode ${versionCode}`);
}

console.log(`版本号已同步为 ${version}`);
