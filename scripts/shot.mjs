import { chromium } from 'playwright-core';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'shots');
await fs.mkdir(OUT, { recursive: true });
const URL = process.env.URL || 'http://localhost:4173/';

/** 跨平台查找本机 Chrome/Edge/Chromium，也可用 CHROME_PATH 显式指定 */
function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const candidates =
    process.platform === 'win32'
      ? [
          'C:/Program Files/Google/Chrome/Application/chrome.exe',
          'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
          path.join(process.env.LOCALAPPDATA || '', 'Google/Chrome/Application/chrome.exe'),
          'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
        ]
      : process.platform === 'darwin'
        ? [
            '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
            '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
            '/Applications/Chromium.app/Contents/MacOS/Chromium',
          ]
        : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  return candidates.find((p) => p && existsSync(p));
}
const executablePath = findChrome();
if (!executablePath) {
  console.error('未找到本机 Chrome/Edge/Chromium，请设置环境变量 CHROME_PATH 指向浏览器可执行文件');
  process.exit(1);
}

const browser = await chromium.launch({ executablePath, headless: true });
const errors = [];

async function newPage(viewport) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, locale: 'zh-CN' });
  const page = await ctx.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`[console] ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`[pageerror] ${err.message}`));
  return { ctx, page };
}

// ---------- 桌面端 ----------
{
  const { ctx, page } = await newPage({ width: 1440, height: 960 });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(OUT, '01-onboarding-desktop.png') });

  // 选一周前 -> 开始补课（直接进补课模式）
  await page.getByRole('button', { name: /开始补课/ }).click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT, '02-catchup-meme.png') });
  const catchupText = await page.locator('.catchup__stepno').innerText();
  console.log('CATCHUP STEP:', catchupText.replace(/\n/g, ' '));

  // 下一个（热榜）
  for (let i = 0; i < 11; i++) {
    await page.getByRole('button', { name: /学会了，下一个/ }).click();
    await page.waitForTimeout(80);
  }
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, '03-catchup-topic.png') });

  // 一路点完
  for (let i = 0; i < 40; i++) {
    const btn = page.getByRole('button', { name: /学会了，下一个|补完了，看报告/ });
    if ((await btn.count()) === 0) break;
    await btn.first().click();
    await page.waitForTimeout(40);
  }
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, '04-catchup-finish.png') });

  await page.getByRole('button', { name: /收下报告/ }).click();
  await page.waitForTimeout(1400);
  // 补完课会弹出「给作者点个 Star」弹窗
  const starVisible = await page.locator('.star-card').count();
  console.log('STAR DIALOG:', starVisible ? 'shown' : 'not shown');
  if (starVisible) {
    await page.screenshot({ path: path.join(OUT, '05-star-dialog.png') });
    await page.getByRole('button', { name: '下次一定' }).click();
    await page.waitForTimeout(400);
  }
  await page.screenshot({ path: path.join(OUT, '05-digest-empty.png'), fullPage: false });

  // 重置本机记录 -> 重新走引导，选一个月前，看补课首页内容
  await page.evaluate(() => localStorage.removeItem('bulang:state:v1'));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /一个月前/ }).click();
  await page.getByRole('button', { name: /开始补课/ }).click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: '退出补课' }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, '06-digest.png') });
  await page.screenshot({ path: path.join(OUT, '06-digest-full.png'), fullPage: true });

  // 展开第一张卡片
  await page.locator('.meme-card').first().click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, '07-digest-card-open.png') });

  // 热梗库
  await page.locator('.sidebar .nav-item', { hasText: '热梗库' }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, '08-memes.png') });
  await page.screenshot({ path: path.join(OUT, '08-memes-full.png'), fullPage: true });

  // 筛选：抖音 + 搜索
  await page.locator('.platform-chips .chip', { hasText: '抖音' }).click();
  await page.waitForTimeout(300);
  await page.locator('.search-box input').fill('奶蛙');
  await page.waitForTimeout(300);
  await page.locator('.search-box__clear').click();
  await page.locator('.period-tab', { hasText: '今年' }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, '09-memes-filtered.png') });

  // 平台热榜
  await page.locator('.sidebar .nav-item', { hasText: '平台热榜' }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, '10-hot.png') });
  await page.screenshot({ path: path.join(OUT, '10-hot-full.png'), fullPage: true });
  await page.locator('.hot-platform', { hasText: '哔哩哔哩' }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, '11-hot-bili.png') });

  // 移动端检查
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, '12-mobile-hot.png'), fullPage: false });
  await page.locator('.bottom-nav__item', { hasText: '补课' }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, '13-mobile-digest.png'), fullPage: false });
  await page.screenshot({ path: path.join(OUT, '13-mobile-digest-full.png'), fullPage: true });
  await page.locator('.bottom-nav__item', { hasText: '热梗库' }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, '14-mobile-memes.png'), fullPage: false });

  await ctx.close();
}

// ---------- 移动端首次引导 ----------
{
  const { ctx, page } = await newPage({ width: 390, height: 844 });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, '15-mobile-onboarding.png') });

  // 移动端：开始补课 → 键盘快速刷完 → 收下报告 → 看 Star 弹窗在窄屏下的排版
  await page.getByRole('button', { name: /开始补课/ }).click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT, '15-mobile-catchup.png') });
  for (let i = 0; i < 45; i++) {
    if (await page.locator('.catchup__finish').count()) break;
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(35);
  }
  const finishBtn = page.getByRole('button', { name: /收下报告/ });
  if (await finishBtn.count()) await finishBtn.click();
  await page.waitForTimeout(1500);
  if (await page.locator('.star-card').count()) {
    await page.screenshot({ path: path.join(OUT, '16-mobile-star.png') });
  }
  await ctx.close();
}

await browser.close();
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
