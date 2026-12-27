#!/usr/bin/env node
/** 同步三端版本号。用法：node scripts/set-version.mjs 1.2.0 */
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

/** 同步 lock 文件里的 version，和 package.json 保持一致 */
function bumpLock(rel) {
  const file = path.join(root, rel);
  if (!fs.existsSync(file)) return;
  const text = fs.readFileSync(file, 'utf8');
  const old = JSON.parse(text).version;
  if (!old || old === version) return;
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const name = JSON.parse(text).name;
  let next = text.replace(
    `  "name": "${name}",${eol}  "version": "${old}",`,
    `  "name": "${name}",${eol}  "version": "${version}",`,
  );
  next = next.replace(
    `      "name": "${name}",${eol}      "version": "${old}",`,
    `      "name": "${name}",${eol}      "version": "${version}",`,
  );
  fs.writeFileSync(file, next, 'utf8');
}

bumpLock('package-lock.json');
bumpLock('apps/web/package-lock.json');
bumpLock('apps/desktop/package-lock.json');

const gradle = path.join(root, 'apps/android/app/build.gradle');
if (fs.existsSync(gradle)) {
  let text = fs.readFileSync(gradle, 'utf8');
  text = text.replace(/versionCode\s+\d+/, `versionCode ${versionCode}`);
  text = text.replace(/versionName\s+"[^"]*"/, `versionName "${version}"`);
  fs.writeFileSync(gradle, text, 'utf8');
  console.log(`已更新 apps/android/app/build.gradle：versionName ${version} / versionCode ${versionCode}`);
}

console.log(`版本号已同步为 ${version}`);
