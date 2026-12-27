import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Capacitor 配置（仅安卓端使用）
 * 网页产物在 apps/web/dist，由 `npm run build:web` 生成。
 * 运行 `npx cap sync android` 会把它拷进安卓工程的 assets/public。
 * 安卓工程不在默认的 ./android，而是通过 android.path 指定到 apps/android。
 */
const config: CapacitorConfig = {
  appId: 'com.bulang.app',
  appName: '补浪',
  webDir: 'apps/web/dist',
  android: {
    path: 'apps/android',
    allowMixedContent: false,
    backgroundColor: '#F4EFE4',
  },
  server: {
    androidScheme: 'https',
  },
  plugins: {
    // 状态栏 / 手势条：浅色背景配深色图标；内边距交给 CSS env(safe-area-inset-*) 处理
    SystemBars: {
      style: 'LIGHT',
      insetsHandling: 'native',
      initialViewportFitValueHint: 'cover',
    },
  },
};

export default config;
