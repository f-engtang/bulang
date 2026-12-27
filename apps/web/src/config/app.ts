const env = import.meta.env;

/** 应用展示名 */
export const APP_NAME = '补浪';
export const APP_SLOGAN = '住校断网，回家一键补课';

/** 版本号：构建时从 apps/web/package.json 注入，发版时同步改三端版本 */
export const APP_VERSION: string = __APP_VERSION__;

/**
 * 作者名与 GitHub 仓库
 * 本地开发可直接改这里；GitHub Actions 构建时会用仓库变量 / 环境变量覆盖：
 *   VITE_AUTHOR、VITE_GITHUB_OWNER、VITE_GITHUB_REPO
 */
export const AUTHOR: string = env.VITE_AUTHOR || 'FENGTANG';
export const GITHUB_OWNER: string = env.VITE_GITHUB_OWNER || 'f-engtang';
export const GITHUB_REPO: string = env.VITE_GITHUB_REPO || 'bulang';

export const GITHUB_URL = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}`;
export const RELEASES_URL = `${GITHUB_URL}/releases`;
export const RELEASES_API = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`;
export const DATA_REMOTE_URL = `https://raw.githubusercontent.com/${GITHUB_OWNER}/${GITHUB_REPO}/main/apps/web/public/data/latest.json`;

export const isRepoConfigured = () =>
  Boolean(GITHUB_OWNER && GITHUB_REPO && !GITHUB_OWNER.includes('your-github-name'));

/** PC / 安卓拉取云端数据时的多个候选源，谁先成功用谁（国内网络下 raw.githubusercontent 经常不通） */
export const DATA_REMOTE_URLS = isRepoConfigured()
  ? [
      `https://cdn.jsdelivr.net/gh/${GITHUB_OWNER}/${GITHUB_REPO}@main/apps/web/public/data/latest.json`,
      `https://${GITHUB_OWNER}.github.io/${GITHUB_REPO}/data/latest.json`,
      DATA_REMOTE_URL,
    ]
  : [];

export const REPO_PLACEHOLDER_HINT =
  '还没有配置 GitHub 仓库。请把 apps/web/src/config/app.ts 里的 GITHUB_OWNER / GITHUB_REPO 改成你的仓库，或在上传 GitHub 后由 Actions 自动注入。';
