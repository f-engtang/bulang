#!/usr/bin/env node
/** 从 apps/web/public/favicon.svg 生成各端图标 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import pngToIco from 'png-to-ico';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const svgPath = path.join(ROOT, 'apps/web/public/favicon.svg');
const svg = await fs.readFile(svgPath);
const webIcons = path.join(ROOT, 'apps/web/public/icons');
const desktopBuild = path.join(ROOT, 'apps/desktop/build');

await fs.mkdir(webIcons, { recursive: true });
await fs.mkdir(desktopBuild, { recursive: true });

const render = (size) => sharp(svg, { density: 384 }).resize(size, size).png().toBuffer();

for (const size of [192, 512]) {
  await fs.writeFile(path.join(webIcons, `icon-${size}.png`), await render(size));
}
await fs.writeFile(path.join(webIcons, 'apple-touch-icon.png'), await render(180));

// maskable：外圈留安全区，底色用荧光绿
const maskableInner = await sharp(svg, { density: 384 }).resize(404, 404).png().toBuffer();
await fs.writeFile(
  path.join(webIcons, 'icon-maskable-512.png'),
  await sharp({ create: { width: 512, height: 512, channels: 4, background: '#D9FF3F' } })
    .composite([{ input: maskableInner, top: 54, left: 54 }])
    .png()
    .toBuffer(),
);

// 桌面端
const icon512 = await render(512);
const icon256 = await render(256);
await fs.writeFile(path.join(desktopBuild, 'icon.png'), icon512);
await fs.writeFile(path.join(desktopBuild, 'icon.ico'), await pngToIco([icon256]));
await fs.writeFile(path.join(ROOT, 'apps/web/public/favicon.ico'), await pngToIco([await render(64)]));

// 安卓端（工程存在时才生成）
const androidRes = path.join(ROOT, 'apps/android/app/src/main/res');
const hasAndroid = await fs
  .access(path.join(androidRes, 'values/strings.xml'))
  .then(() => true)
  .catch(() => false);

if (hasAndroid) {
  const logoSvg = await fs.readFile(svgPath, 'utf8');
  // 去掉荧光绿底板，只保留墨线波浪 + 珊瑚橙圆点，用作自适应图标前景（底色由 ic_launcher_background 提供）
  const foregroundSvg = logoSvg.replace(/<rect[^>]*\/>/, '');
  // 圆形图标：圆形底板 + 完整内容
  const roundSvg = logoSvg.replace(
    /<rect[^>]*\/>/,
    '<circle cx="256" cy="256" r="244" fill="#D9FF3F" stroke="#141414" stroke-width="24"/>',
  );

  const mipmaps = [
    ['mdpi', 48, 108],
    ['hdpi', 72, 162],
    ['xhdpi', 96, 216],
    ['xxhdpi', 144, 324],
    ['xxxhdpi', 192, 432],
  ];

  for (const [density, legacySize, fgSize] of mipmaps) {
    const dir = path.join(androidRes, `mipmap-${density}`);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(
      path.join(dir, 'ic_launcher.png'),
      await sharp(svg, { density: 384 }).resize(legacySize, legacySize).png().toBuffer(),
    );
    await fs.writeFile(
      path.join(dir, 'ic_launcher_round.png'),
      await sharp(Buffer.from(roundSvg), { density: 384 }).resize(legacySize, legacySize).png().toBuffer(),
    );
    // 自适应前景：内容控制在中间约 78%，落在 66dp 安全区内
    const innerSize = Math.round(fgSize * 0.78);
    const inner = await sharp(Buffer.from(foregroundSvg), { density: 384 })
      .resize(innerSize, innerSize)
      .png()
      .toBuffer();
    const offset = Math.round((fgSize - innerSize) / 2);
    await fs.writeFile(
      path.join(dir, 'ic_launcher_foreground.png'),
      await sharp({ create: { width: fgSize, height: fgSize, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
        .composite([{ input: inner, top: offset, left: offset }])
        .png()
        .toBuffer(),
    );
  }

  // 自适应图标底色改成荧光绿
  await fs.writeFile(
    path.join(androidRes, 'values/ic_launcher_background.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#D9FF3F</color>
</resources>
`,
    'utf8',
  );

  // 启动图：奶油纸底 + 居中图标（沿用模板尺寸，逐张覆盖）
  const splashDirs = (await fs.readdir(androidRes)).filter((d) => d.startsWith('drawable'));
  for (const d of splashDirs) {
    const dir = path.join(androidRes, d);
    for (const file of await fs.readdir(dir)) {
      if (file !== 'splash.png') continue;
      const target = path.join(dir, file);
      const meta = await sharp(target).metadata();
      const w = meta.width || 480;
      const h = meta.height || 320;
      const logoSize = Math.round(Math.min(w, h) * 0.26);
      const logo = await sharp(svg, { density: 384 }).resize(logoSize, logoSize).png().toBuffer();
      await sharp({ create: { width: w, height: h, channels: 4, background: '#F4EFE4' } })
        .composite([
          {
            input: logo,
            top: Math.round((h - logoSize) / 2),
            left: Math.round((w - logoSize) / 2),
          },
        ])
        .png()
        .toFile(target);
    }
  }

  console.log('安卓图标与启动图已生成：mipmap-* / ic_launcher_background / splash');
}

console.log('图标已生成：web icons / apple-touch-icon / desktop icon.png + icon.ico');
