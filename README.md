# 补浪 BULANG

> 住校断网，回家一键补课。

给住宿生用的「互联网补课站」：把每周、每月、每季、每年的网络热梗，以及微博 / 抖音 / B 站 / 贴吧 / 百度 / 头条六个平台的实时热榜收在一起。回家打开，先告诉你断网这几天互联网又整了多少新活，再一条条刷完补课，点击任意热梗或热榜直接跳到原平台。

支持 **PC 客户端 / 网页版 / 安卓客户端** 三端，内置版本号、作者、GitHub 地址和一键更新。

- 网页版在线体验：https://f-engtang.github.io/bulang/
- 仓库与 Releases：https://github.com/f-engtang/bulang
- 作者：FENGTANG

---

## 功能

- **断网起点 + 一键补课**：首次选择断网起点（一周前 / 两周前 / 一个月前 / 自定义），首页实时显示「你断网了 N 天，互联网又整了 X 个新活」；一键补课全屏逐条刷（新梗 + 每平台热榜 TOP4），可以「学会了，下一个 / 先跳过」，键盘 ← → / Esc 操作，结束后生成补课报告并自动把断网起点更新为此刻。
- **热梗库**：内置 84 条人工校对的 2026 热梗，支持 本周 / 本月 / 本季 / 今年 滚动窗口、平台筛选、类型筛选、搜索、收藏、分页加载。展开卡片可看「是什么 / 出处 / 怎么用」。
- **平台热榜**：六个平台实时热榜，TOP3 领奖台 + 列表，点击直接跳转原平台。
- **按平台跳转**：热梗按所属平台跳到对应搜索 / 话题页，热榜跳原文链接。
- **数据自动更新**：`scripts/collect.mjs` 直接抓各平台公开接口，GitHub Actions 每 2 小时跑一次并提交；客户端启动时拉取最新数据，离线时回退内置快照。
- **给作者点 Star**：补完一轮课后弹一次贴纸风求 Star 弹窗，点按钮才跳转 GitHub；选「下次一定」后 14 天内不再打扰，点过 Star 就永远不弹。
- **一键更新**：设置页检查 GitHub Releases 最新版本；PC 端自动下载安装包并启动安装器，安卓端下载 APK 并拉起系统安装器；网页版直接刷新页面即可。
- **网页版精简模式**：只保留补课、热梗库、热榜，隐藏「我的」、收藏、刷新热榜、一键更新，并在侧栏引导下载客户端——避免网页版分流正式用户。

## 目录结构

```
.
├─ apps/
│  ├─ web/                 React 19 + Vite 8 + TypeScript，三端共用界面与逻辑
│  │  ├─ src/config/app.ts 作者名、GitHub 仓库、数据源地址
│  │  ├─ src/data/snapshot.json  打包进应用的数据快照（构建前由 latest.json 同步生成）
│  │  └─ public/data/latest.json 唯一权威数据文件（运行时拉取 / 热更新 / git 追踪）
│  ├─ desktop/             Electron 45 + electron-builder（Windows / macOS / Linux）
│  └─ android/             Capacitor 9 安卓工程（Gradle，CI 构建 APK）
├─ data/memes.json         人工校对的热梗库（84 条）
├─ scripts/
│  ├─ collect.mjs          抓取六平台热榜 → latest.json（构建时同步出 snapshot.json）
│  ├─ sync-snapshot.mjs    构建前把 latest.json 同步为 src/data/snapshot.json
│  ├─ gen-icons.mjs        从 favicon.svg 生成三端图标与安卓启动图
│  ├─ set-version.mjs      同步三端版本号
│  ├─ test-desktop.mjs     Electron 桥接 / IPC / 更新检查自测
│  └─ shot.mjs             Playwright 截图 / 流程自测
├─ capacitor.config.ts     Capacitor 配置（appId com.bulang.app，webDir apps/web/dist）
└─ .github/workflows/
   ├─ deploy-web.yml       推送 main → 构建并部署网页版到 GitHub Pages
   ├─ collect-hot.yml      每 2 小时抓热榜并提交数据
   └─ release.yml          推送 v* 标签 → 打包三端并发布 Release
```

## 本地开发

环境要求：Node.js 22+（同步安卓工程需要 Node 24+，Capacitor 9 CLI 的限制）；安卓本地打包还需要 JDK 21 与 Android SDK，没有的话直接用 GitHub Actions 云端构建。

```bash
# 网页端
npm install --prefix apps/web
npm run dev                # http://localhost:5173

# 抓一次热榜（更新 apps/web/public/data/latest.json，构建时自动同步出 snapshot.json）
npm install                # 根目录依赖（图标脚本 / 采集脚本 / Capacitor CLI）
npm run collect

# PC 客户端
npm install --prefix apps/desktop
npm run desktop:dev        # 需要先 npm run dev 起网页服务
npm run desktop:pack       # 只打包成免安装目录，快速验证
npm run desktop:dist       # 生成 Windows 安装包（apps/desktop/release/）

# 安卓端
npm run build:web
npx cap sync android       # 把网页产物同步进 apps/android
npm run android:open       # 用 Android Studio 打开（需本机装好 Android SDK）
```

自测脚本（输出截图到 `shots/`）：

```bash
npm run test:desktop       # 启动 Electron，校验桥接、IPC、更新检查与界面（可传打包后的 补浪.exe 路径）
npm run test:web           # 用本机 Chrome 跑网页版完整流程截图（需先 npm run preview）
```

## 配置作者与仓库

应用内显示的版本号、作者、GitHub 地址来自 `apps/web/src/config/app.ts`，支持两种方式覆盖：

1. **本地直接改** `apps/web/src/config/app.ts` 里的 `AUTHOR`、`GITHUB_OWNER`、`GITHUB_REPO`（当前为 `FENGTANG` / `f-engtang` / `bulang`；仓库建好后无需再改，Actions 构建时还会用仓库变量或仓库信息覆盖）。
2. **GitHub Actions 自动注入（推荐）**：在仓库 `Settings → Secrets and variables → Actions → Variables` 新建：

   | Variable | 说明 | 不填时默认 |
   | --- | --- | --- |
   | `VITE_AUTHOR` | 应用内显示的作者名 | `FENGTANG` |
   | `VITE_GITHUB_OWNER` | GitHub 用户名 / 组织名 | 仓库所有者 |
   | `VITE_GITHUB_REPO` | 仓库名 | 当前仓库名 |

   构建时通过 `VITE_AUTHOR` / `VITE_GITHUB_OWNER` / `VITE_GITHUB_REPO` 环境变量写入，不需要改代码。

## 上传 GitHub 后的首次配置

1. 新建仓库并推送本仓库代码（默认分支 `main`）。
2. **开启 Actions 写入权限**：`Settings → Actions → General → Workflow permissions` 选 `Read and write permissions`（定时采集和发布 Release 需要写权限）。
3. **开启网页版部署**：`Settings → Pages → Build and deployment → Source` 选 `GitHub Actions`。之后每次推送到 `main`，`Deploy Web` 会自动构建并部署，地址形如 `https://<用户名>.github.io/<仓库名>/`。
4. **配置安卓正式签名（发版必需）**：见下一节。证书文件被 `.gitignore` 忽略、不会随仓库分发，需要你自己生成一次并填进 Secrets；未配置时安卓 Release 会直接中止，不会用 debug 或临时签名糊弄过去。
5. **（可选）配置 Variables**：见上一节。

## 发版与一键更新

三端版本号必须一致，发版前先同步版本号，再打标签推送：

```bash
npm run release:version 1.1.0   # 同步根 / web / desktop / android 四处版本号（安卓同时换算 versionCode）
git add -A && git commit -m "chore: release v1.1.0"
git tag v1.1.0
git push origin main --tags
```

推送标签后 `Release` 工作流会自动：

- 构建网页产物并注入作者 / 仓库信息；
- 打包 Windows（`Bulang-Setup-<版本>.exe`）、macOS（`Bulang-<版本>.dmg`）、Linux（`Bulang-<版本>.AppImage`）；
- 用 Capacitor 同步安卓工程并构建签名 APK（`Bulang-<版本>.apk`）；
- 把全部安装包发布到 GitHub Releases（自动生成更新日志）。

客户端「我的 → 检查更新」读取的就是这个最新 Release：

- **PC 端**：主进程请求 GitHub API 避开跨域，按当前系统挑安装包（Windows 优先选 `Setup` 的 exe，macOS 选 dmg，Linux 选 AppImage），下载到系统临时目录 `bulang-updates` 后启动安装器并退出旧版本；
- **安卓端**：用 `@capacitor/filesystem` 下载 APK 到缓存目录，再用 `@capacitor-community/file-opener` 拉起系统安装器（首次需要允许「安装未知应用」）；
- **网页端**：不提供应用内更新（精简模式），刷新即最新。

> 安卓升级安装要求新旧 APK 使用**同一份签名**且 `versionCode` 递增。所以正式发版请在仓库 Secrets 里配置固定签名（证书为 PKCS12 格式，别名 `bulang`）：
>
> 证书属于私有凭据，**不会随仓库分发**：`android-signing/` 及 `*.p12` 已被 `.gitignore` 忽略。创建者本机生成的 `bulang-release.p12`、`bulang-release.p12.b64`、`CREDENTIALS.txt` 仅在那台机器上存在；克隆本仓库后请按下方命令自行生成一份并长期固定使用，再把对应值填进 Secrets：
>
> | Secret | 说明 |
> | --- | --- |
> | `ANDROID_KEYSTORE_BASE64` | `android-signing/bulang-release.p12.b64` 文件的全部内容（一行） |
> | `ANDROID_KEYSTORE_PASSWORD` | 见 `android-signing/CREDENTIALS.txt` |
> | `ANDROID_KEY_ALIAS` | `bulang` |
> | `ANDROID_KEY_PASSWORD` | 与 `ANDROID_KEYSTORE_PASSWORD` 相同 |
>
> 也可以自己重新生成（JDK 9+ 的 keytool 默认输出 PKCS12）：
>
> ```bash
> keytool -genkeypair -v -keystore bulang-release.p12 -storetype PKCS12 -storepass 你的密码 -keypass 你的密码 \
>   -alias bulang -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=你的名字, O=Bulang, C=CN"
> base64 -w 0 bulang-release.p12 > bulang-release.p12.b64   # macOS 用 base64 -i
> ```
>
> **务必离线备份证书和密码**：证书丢失后新 APK 签名不同，已安装用户无法覆盖升级。未配置上述 Secrets 时，`release.yml` 与 `build.gradle` 会直接中止 release 构建（不回退 debug 签名、不自动生成临时证书），从机制上杜绝签名漂移。

## 数据说明

- `data/memes.json`：人工整理校对的热梗库，字段 `id / title / aliases / date / precision(day|month) / heat / category / platforms / summary / what / origin / example / source`。修改后运行 `npm run collect:offline` 重新生成快照（保留已有热榜数据）。
- `scripts/collect.mjs`：抓取六个平台公开热榜接口——微博、抖音、B 站热门、今日头条、百度贴吧、百度热搜。小红书没有稳定公开热榜接口，只作为热梗的平台标签。离线模式（`--offline`）与全部抓取失败时都会沿用上一次 `latest.json` 里的热榜，不会把线上数据清空。
- 客户端优先使用 `latest.json` 与本地缓存里 `generatedAt` 较新的那份，离线自动回退内置 `snapshot.json`。PC / 安卓拉取云端数据时会并发请求 jsDelivr、GitHub Pages、raw.githubusercontent 三个源，谁先成功用谁（国内网络下 raw 经常不通，多源兜底）。

## 其他

- 界面与图标全部自绘，字体用开源的得意黑（`@fontsource/smiley-sans`，SIL OFL）。
- 热榜数据来自各平台公开接口，仅作学习与信息聚合用途，版权归原平台所有；应用内点击均跳转回原平台。
- License: MIT
