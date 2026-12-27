import { APP_NAME, APP_SLOGAN } from '../config/app';

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`brand ${compact ? 'brand--compact' : ''}`}>
      <img className="brand__mark" src="./favicon.svg" alt="" width={44} height={44} />
      <div className="brand__text">
        <strong>{APP_NAME}</strong>
        {!compact && <span>{APP_SLOGAN}</span>}
      </div>
    </div>
  );
}
