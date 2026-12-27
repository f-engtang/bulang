const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const https = require('node:https');

const DEV_URL = process.env.BULANG_DEV_URL || '';
let mainWindow = null;

function isHttpUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

// 安装包只允许从 GitHub 官方域名下载（含 Release 资源的 CDN 重定向目标）
const ALLOWED_ASSET_HOSTS = new Set([
  'github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
  'github-releases.githubusercontent.com',
  'raw.githubusercontent.com',
]);

function isAllowedAssetUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && ALLOWED_ASSET_HOSTS.has(u.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function requestJson(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        headers: {
          'User-Agent': 'Bulang-Desktop-Updater',
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
        },
      },
      (res) => {
        const status = res.statusCode || 0;
        if (status >= 300 && status < 400 && res.headers.location && redirects < 5) {
          res.resume();
          resolve(requestJson(new URL(res.headers.location, url).toString(), redirects + 1));
          return;
        }
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
          if (body.length > 2 * 1024 * 1024) req.destroy(new Error('响应过大'));
        });
        res.on('end', () => resolve({ status, body }));
      },
    );
    req.on('error', reject);
    req.setTimeout(20000, () => req.destroy(new Error('请求超时')));
  });
}

function downloadFile(url, dest, onProgress, redirects = 0) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      { headers: { 'User-Agent': 'Bulang-Desktop-Updater', Accept: 'application/octet-stream' } },
      (res) => {
        const status = res.statusCode || 0;
        if (status >= 300 && status < 400 && res.headers.location && redirects < 5) {
          res.resume();
          const next = new URL(res.headers.location, url).toString();
          if (!isAllowedAssetUrl(next)) {
            reject(new Error('下载重定向到非 GitHub 官方域名，已中止'));
            return;
          }
          resolve(downloadFile(next, dest, onProgress, redirects + 1));
          return;
        }
        if (status !== 200) {
          res.resume();
          reject(new Error(`下载失败（HTTP ${status}）`));
          return;
        }
        const total = Number(res.headers['content-length'] || 0);
        let received = 0;
        let lastTick = 0;
        const out = fs.createWriteStream(dest);
        res.on('data', (chunk) => {
          received += chunk.length;
          const now = Date.now();
          if (now - lastTick > 150) {
            lastTick = now;
            onProgress({ received, total });
          }
        });
        res.pipe(out);
        out.on('finish', () => {
          onProgress({ received, total });
          out.close(() => resolve(dest));
        });
        out.on('error', reject);
        res.on('error', reject);
      },
    );
    req.on('error', reject);
    req.setTimeout(60000, () => req.destroy(new Error('下载超时，请检查网络后重试')));
  });
}

function createWindow() {
  const devIcon = path.join(__dirname, 'build', 'icon.png');
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 1000,
    minHeight: 680,
    title: '补浪',
    backgroundColor: '#F4EFE4',
    show: false,
    autoHideMenuBar: true,
    // 打包后窗口图标由可执行文件自带（build/icon.ico），这里只给开发环境兜底
    icon: fs.existsSync(devIcon) ? devIcon : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  mainWindow.once('ready-to-show', () => mainWindow.show());

  if (DEV_URL) {
    mainWindow.loadURL(DEV_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, 'web-dist', 'index.html'));
  }

  // 所有外链（平台热榜、GitHub）都用系统默认浏览器打开，不在应用内开新窗口
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isHttpUrl(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const current = mainWindow?.webContents.getURL() || '';
    if (url !== current && isHttpUrl(url)) {
      event.preventDefault();
      void shell.openExternal(url);
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerIpc() {
  ipcMain.handle('shell:openExternal', async (_event, url) => {
    if (!isHttpUrl(url)) return { ok: false, error: '不支持的链接' };
    await shell.openExternal(url);
    return { ok: true };
  });

  ipcMain.handle('update:check', async (_event, owner, repo) => {
    if (!owner || !repo || String(owner).includes('your-github-name')) {
      return {
        ok: false,
        configured: false,
        error: '还没有配置 GitHub 仓库。请修改 apps/web/src/config/app.ts 里的 GITHUB_OWNER / GITHUB_REPO，或上传 GitHub 后由 Actions 自动注入。',
      };
    }
    if (!/^[\w.-]+$/.test(owner) || !/^[\w.-]+$/.test(repo)) {
      return { ok: false, configured: true, error: 'GitHub 仓库名格式不正确' };
    }
    try {
      const { status, body } = await requestJson(`https://api.github.com/repos/${owner}/${repo}/releases/latest`);
      if (status === 404) {
        return {
          ok: false,
          configured: true,
          error: '仓库里还没有 Release。先在 GitHub 创建一个以 v 开头的标签（例如 v1.0.0）触发自动构建。',
        };
      }
      if (status === 403) {
        return { ok: false, configured: true, error: 'GitHub API 请求过于频繁，请稍后再试。' };
      }
      if (status !== 200) {
        return { ok: false, configured: true, error: `检查更新失败（HTTP ${status}）` };
      }
      const raw = JSON.parse(body);
      const release = {
        version: String(raw.tag_name || raw.name || '').replace(/^v/i, ''),
        tagName: String(raw.tag_name || raw.name || ''),
        name: String(raw.name || raw.tag_name || ''),
        notes: String(raw.body || ''),
        publishedAt: String(raw.published_at || ''),
        htmlUrl: String(raw.html_url || ''),
        assets: Array.isArray(raw.assets)
          ? raw.assets.map((a) => ({
              name: String(a.name || ''),
              url: String(a.browser_download_url || ''),
              size: Number(a.size || 0),
              contentType: a.content_type ? String(a.content_type) : undefined,
            }))
          : [],
      };
      return { ok: true, configured: true, release };
    } catch (err) {
      return { ok: false, configured: true, error: `网络异常，检查更新失败：${err.message || err}` };
    }
  });

  ipcMain.handle('update:download', async (event, url, fileName) => {
    if (!isAllowedAssetUrl(url)) return { ok: false, error: '只允许从 GitHub 官方域名下载安装包' };
    const safeName = path.basename(String(fileName || 'Bulang-Setup.exe')).replace(/[^\w.-]/g, '_');
    if (!/\.(exe|msi|dmg|zip|AppImage|deb)$/i.test(safeName)) {
      return { ok: false, error: '不支持的安装包格式' };
    }
    const dir = path.join(app.getPath('temp'), 'bulang-updates');
    const dest = path.join(dir, safeName);
    try {
      await fsp.mkdir(dir, { recursive: true });
      await fsp.rm(dest, { force: true });
      await downloadFile(url, dest, ({ received, total }) => {
        if (event.sender.isDestroyed()) return;
        event.sender.send('update:progress', {
          phase: 'downloading',
          received,
          total,
          percent: total > 0 ? Math.min(100, Math.round((received / total) * 100)) : 0,
        });
      });
      if (event.sender.isDestroyed()) return { ok: true, filePath: dest };
      event.sender.send('update:progress', { phase: 'ready', percent: 100 });
      return { ok: true, filePath: dest };
    } catch (err) {
      return { ok: false, error: `安装包下载失败：${err.message || err}` };
    }
  });

  ipcMain.handle('update:install', async (_event, filePath) => {
    try {
      const dir = path.join(app.getPath('temp'), 'bulang-updates');
      const resolved = path.resolve(String(filePath || ''));
      if (!resolved.startsWith(path.resolve(dir) + path.sep)) {
        return { ok: false, error: '安装包路径不合法' };
      }
      if (!fs.existsSync(resolved)) return { ok: false, error: '安装包不存在，请重新下载' };

      if (process.platform === 'win32') {
        const child = require('node:child_process').spawn(resolved, [], {
          detached: true,
          stdio: 'ignore',
        });
        child.unref();
        setTimeout(() => app.exit(0), 700);
        return { ok: true };
      }
      const err = await shell.openPath(resolved);
      if (err) return { ok: false, error: err };
      setTimeout(() => app.exit(0), 700);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: `启动安装程序失败：${err.message || err}` };
    }
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    registerIpc();
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
