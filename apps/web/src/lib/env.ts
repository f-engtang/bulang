export function isDesktop(): boolean {
  return Boolean(typeof window !== 'undefined' && window.bulang?.isDesktop);
}

export function isNativeApp(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

export function isWeb(): boolean {
  return !isDesktop() && !isNativeApp();
}

export function clientKind(): 'web' | 'desktop' | 'android' {
  if (isDesktop()) return 'desktop';
  if (isNativeApp()) return 'android';
  return 'web';
}

export function clientLabel(): string {
  const k = clientKind();
  return k === 'desktop' ? 'PC 客户端' : k === 'android' ? '安卓客户端' : '网页版';
}
