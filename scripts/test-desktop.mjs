#!/usr/bin/env node
/**
 * 桌面端（Electron）自测：
 *   1. 启动 Electron 应用，确认窗口加载、preload 桥接可用、版本号正确；
 *   2. 走一遍首次引导 + 补课首页，截图；
 *   3. 校验主进程 IPC：外链校验、更新检查（占位仓库 / 真实公共仓库）、下载与安装路径校验；
 *   4. 校验「我的 → 检查更新」未配置仓库时的提示。
 * 用法：node scripts/test-desktop.mjs [electron 可执行文件]
 */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { _electron as electron } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DESKTOP = path.join(ROOT, 'apps/desktop');
const SHOTS = path.join(ROOT, 'shots');
const VERSION = JSON.parse(await fs.readFile(path.join(ROOT, 'apps/web/package.json'), 'utf8')).version;
const VERSION_RE = new RegExp(`v${VERSION.replace(/\./g, '\\.')}`);
// 从根 package.json 的 repository 动态读取仓库，fork 仓库也能直接跑自测
const ROOT_PKG = JSON.parse(await fs.readFile(path.join(ROOT, 'package.json'), 'utf8'));
const repoMatch = String(ROOT_PKG.repository?.url || '').match(/github\.com[:/]([^/]+)\/([^/.]+)/);
const OWNER = repoMatch?.[1] || 'f-engtang';
const REPO = repoMatch?.[2] || 'bulang';
await fs.mkdir(SHOTS, { recursive: true });

const defaultExe =
  process.platform === 'win32'
    ? path.join(DESKTOP, 'node_modules/electron/dist/electron.exe')
    : process.platform === 'darwin'
      ? path.join(DESKTOP, 'node_modules/electron/dist/Electron.app/Contents/MacOS/Electron')
      : path.join(DESKTOP, 'node_modules/electron/dist/electron');
const exe = process.argv[2] || defaultExe;
// 传打包后的 补浪.exe 时不需要再给应用目录参数
const packaged = !/^electron(\.exe)?$/i.test(path.basename(exe));
const appArg = packaged ? [] : [DESKTOP];

const log = (...a) => console.log(...a);
const errors = [];
let failed = 0;
function check(name, ok, extra = '') {
  if (ok) log(`PASS  ${name}${extra ? ' — ' + extra : ''}`);
  else {
    failed++;
    log(`FAIL  ${name}${extra ? ' — ' + extra : ''}`);
  }
}

// 有些终端带 ELECTRON_RUN_AS_NODE=1，会让 Electron 当纯 Node 启起来然后崩
const launchEnv = { ...process.env };
delete launchEnv.ELECTRON_RUN_AS_NODE;

const app = await electron.launch({
  executablePath: exe,
  // 用临时 userData 目录，每次都当首次启动
  // 无 GPU 的沙箱里加这几个参数，正常桌面不用
  args: [...appArg, `--user-data-dir=${path.join(os.tmpdir(), `bulang-desktop-test-${Date.now()}`)}`, '--disable-gpu', '--in-process-gpu', '--no-sandbox'],
  env: launchEnv,
  timeout: 60000,
});

const page = await app.firstWindow();
page.on('console', (m) => {
  // 网络请求失败会被 Chromium 记成 console error，不算脚本报错
  if (m.type() === 'error' && !/Failed to load resource|ERR_CONNECTION|ERR_NAME_NOT_RESOLVED|ERR_TIMED_OUT/.test(m.text())) {
    errors.push(m.text());
  }
});
page.on('pageerror', (e) => errors.push(String(e)));

await page.waitForLoadState('domcontentloaded');
await page.waitForSelector('.onboarding, .sidebar', { timeout: 20000 });

// 1. preload 桥接
const bridge = await page.evaluate(() => ({
  isDesktop: window.bulang?.isDesktop,
  platform: window.bulang?.platform,
  hasCheck: typeof window.bulang?.checkUpdate === 'function',
  hasDownload: typeof window.bulang?.downloadUpdate === 'function',
  hasInstall: typeof window.bulang?.installUpdate === 'function',
  hasOpen: typeof window.bulang?.openExternal === 'function',
}));
check('preload 桥接可用', bridge.isDesktop === true && bridge.hasCheck && bridge.hasDownload && bridge.hasInstall && bridge.hasOpen, JSON.stringify(bridge));
check('平台识别正确', bridge.platform === process.platform, `${bridge.platform} (期望 ${process.platform})`);

// 2. 首次引导
const onboarding = await page.locator('.onboarding').count();
check('首次启动显示引导', onboarding === 1);
await page.screenshot({ path: path.join(SHOTS, 'desktop-01-onboarding.png') });
const startBtn = page.locator('.onboarding button.btn--primary, .onboarding button').filter({ hasText: /开始补课|进入|一键补课|好了/ }).first();
if (await startBtn.count()) {
  await startBtn.click();
  await page.waitForTimeout(900);
  // 「开始补课」会直接进入全屏补课模式，截一张图后按 Esc 退出
  if (await page.locator('.catchup').count()) {
    await page.screenshot({ path: path.join(SHOTS, 'desktop-01b-catchup.png') });
    await page.keyboard.press('Escape');
    await page.waitForSelector('.catchup', { state: 'detached', timeout: 10000 });
  }
}
const sidebar = await page.locator('.sidebar').count();
check('进入主界面', sidebar >= 1);
await page.screenshot({ path: path.join(SHOTS, 'desktop-02-digest.png') });

// 3. 顶栏与侧栏信息
const topClient = (await page.locator('.topbar__client').innerText()).trim();
check('顶栏显示 PC 客户端标识', topClient === 'PC 客户端', topClient);
const sideText = (await page.locator('.sidebar').innerText()).replace(/\s+/g, ' ');
check('侧栏显示版本号与作者', VERSION_RE.test(sideText) && /FENGTANG/.test(sideText), sideText.slice(-40));

// 4. IPC 校验（跨平台：不写死 Windows 系统路径）
const sensitivePath =
  process.platform === 'win32'
    ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'cmd.exe')
    : '/bin/sh';
const ipc = await page.evaluate(
  async ({ sensitivePath, repoOwner, repoName, version }) => {
    const out = {};
    out.badUrl = await window.bulang.openExternal(`file://${sensitivePath}`);
    out.badDownload = await window.bulang.downloadUpdate('ftp://example.com/x.exe', 'x.exe');
    out.badHost = await window.bulang.downloadUpdate('https://example.com/x.exe', 'x.exe');
    out.badMirror = await window.bulang.downloadUpdate('https://ghproxy.net/https://example.com/x.exe', 'x.exe');
    out.badExt = await window.bulang.downloadUpdate('https://github.com/foo/bar/releases/download/v1/x.txt', 'x.txt');
    out.badInstall = await window.bulang.installUpdate(sensitivePath);
    out.placeholder = await window.bulang.checkUpdate('your-github-name', 'bulang');
    out.badOwner = await window.bulang.checkUpdate('../etc', 'x');
    out.missing = await window.bulang.checkUpdate('bulang-no-such-owner-xyz', 'no-such-repo-xyz');
    out.real = await window.bulang.checkUpdate('electron', 'electron');
    return out;
  },
  { sensitivePath },
);
check('拒绝非 http(s) 外链', ipc.badUrl.ok === false);
check(
  '拒绝非 GitHub 官方域名下载',
  ipc.badDownload.ok === false && ipc.badHost.ok === false && ipc.badMirror.ok === false,
);
check('拒绝非安装包后缀', ipc.badExt.ok === false && /格式/.test(ipc.badExt.error || ''), ipc.badExt.error);
check('拒绝临时目录外的安装路径', ipc.badInstall.ok === false && /不合法/.test(ipc.badInstall.error || ''), ipc.badInstall.error);
check('占位仓库返回未配置', ipc.placeholder.ok === false && ipc.placeholder.configured === false, ipc.placeholder.error?.slice(0, 40));
check('非法仓库名被拦截', ipc.badOwner.ok === false, ipc.badOwner.error);
check('不存在的仓库返回中文提示', ipc.missing.ok === false && /Release|404|失败/.test(ipc.missing.error || ''), ipc.missing.error);
check(
  '真实 GitHub 仓库检查更新成功',
  ipc.real.ok === true && ipc.real.release && /^\d/.test(ipc.real.release.version) && ipc.real.release.assets.length > 0,
  ipc.real.ok ? `latest=${ipc.real.release.tagName} assets=${ipc.real.release.assets.length}` : ipc.real.error,
);
// 真实下载校验：取线上已发布 Release 的最小资产，不依赖当前待发版本号；慢网超时则 SKIP
const dlPromise = page.evaluate(async ({ owner, repo }) => {
  const rel = await window.bulang.checkUpdate(owner, repo);
  if (!rel.ok) return { ok: false, error: rel.error };
  const assets = rel.release.assets || [];
  const apk = assets.find((a) => /\.apk$/i.test(a.name)) || assets[0];
  if (!apk) return { ok: false, error: '线上没有可下载的资产' };
  return window.bulang.downloadUpdate(apk.url, `bulang-download-check-${Date.now()}.zip`);
}, { owner: OWNER, repo: REPO });
const dlResult = await Promise.race([
  dlPromise.catch((e) => ({ ok: false, error: String(e) })),
  new Promise((resolve) => setTimeout(() => resolve({ skipped: true }), 30000)),
]);
if (dlResult.skipped) {
  log('SKIP  真实下载安装包 — 出口网速较慢，超过 30s 未下完，跳过');
} else if (dlResult.ok && dlResult.filePath) {
  const stat = await fs.stat(dlResult.filePath).catch(() => null);
  check('真实下载安装包（官方源 + 镜像回退）成功', Boolean(stat && stat.size > 1024 * 1024), `${((stat?.size || 0) / 1024 / 1024).toFixed(2)} MB`);
  await fs.rm(dlResult.filePath, { force: true }).catch(() => {});
} else {
  check('真实下载安装包（官方源 + 镜像回退）成功', false, dlResult.error);
}

// 5. 「我的」→ 检查更新 未配置提示
await page.locator('.nav-item').filter({ hasText: '我的' }).first().evaluate((el) => el.click());
await page.waitForSelector('.view--me', { timeout: 10000 });
const meText = (await page.locator('.view--me').innerText()).replace(/\s+/g, ' ');
check(`「我的」显示版本号 v${VERSION}`, VERSION_RE.test(meText));
check(
  '「我的」显示作者与 GitHub 地址',
  /作者/.test(meText) && meText.includes(`github.com/${OWNER}/${REPO}`),
  meText.match(/github\.com\/\S+/)?.[0] || '',
);
check('「我的」显示客户端类型', /PC 客户端/.test(meText));
await page.screenshot({ path: path.join(SHOTS, 'desktop-03-me.png'), fullPage: true });

// 点「检查更新」：已是最新版，或 API 限流时给中文提示
const checkBtn = page.locator('.update-panel button').filter({ hasText: '检查更新' }).first();
await checkBtn.click();
await page.waitForSelector('.update-ok, .update-error, .update-found', { timeout: 15000 });
if (await page.locator('.update-ok').count()) {
  const okText = (await page.locator('.update-ok').innerText()).replace(/\s+/g, ' ');
  check('检查更新显示已是最新版本', new RegExp(`已是最新版本 v${VERSION.replace(/\./g, '\\.')}`).test(okText), okText.slice(0, 60));
  await page.screenshot({ path: path.join(SHOTS, 'desktop-04-update-latest.png') });
} else if (await page.locator('.update-error').count()) {
  const errText = (await page.locator('.update-error').innerText()).replace(/\s+/g, ' ');
  check('检查更新失败时给出中文提示', /频繁|网络|Release/.test(errText), errText.slice(0, 80));
  await page.screenshot({ path: path.join(SHOTS, 'desktop-04-update-error.png') });
} else {
  check('检查更新发现新版本', true);
  await page.screenshot({ path: path.join(SHOTS, 'desktop-04-update-found.png') });
}

check('控制台无报错', errors.length === 0, errors.slice(0, 3).join(' | '));

await app.close();
log(failed === 0 ? '\n桌面端自测全部通过' : `\n桌面端自测有 ${failed} 项失败`);
process.exit(failed === 0 ? 0 : 1);
