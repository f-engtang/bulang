import { useEffect, useRef } from 'react';
import { GITHUB_URL } from '../config/app';
import { openExternal } from '../lib/platforms';
import { Icon } from './Icons';

interface StarDialogProps {
  /** 去 GitHub 点了 Star（或用户表示已经点过） */
  onStarred: () => void;
  /** 下次一定 / 关闭弹窗 */
  onLater: () => void;
}

/**
 * 「给作者点个 Star」弹窗：补完一轮课后弹一次，关掉后 14 天内不再打扰。
 */
export function StarDialog({ onStarred, onLater }: StarDialogProps) {
  const primaryRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    primaryRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onLater();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onLater]);

  const goStar = () => {
    void openExternal(GITHUB_URL);
    onStarred();
  };

  return (
    <div className="modal-backdrop star-backdrop" role="dialog" aria-modal="true" aria-label="给作者点个 Star" onClick={onLater}>
      <div className="modal-card star-card" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="icon-btn star-card__close" onClick={onLater} aria-label="关闭">
          <Icon name="close" size={20} />
        </button>

        <div className="star-card__badge" aria-hidden="true">
          <Icon name="star" size={30} />
        </div>
        <span className="eyebrow">STAR · 支持作者</span>
        <h3>
          补完课了，
          <br />
          给作者点个 <em>Star</em> 吧
        </h3>
        <p className="star-card__desc">
          补浪是免费开源的，没有广告也不收钱。去 GitHub 点一颗 Star，就是给作者最大的鼓励，也能让更多住校生发现它。
        </p>

        <div className="star-card__repo">
          <Icon name="github" size={17} />
          <span>{GITHUB_URL.replace(/^https?:\/\//, '')}</span>
        </div>

        <button ref={primaryRef} type="button" className="btn btn--primary btn--lg btn--block star-card__go" onClick={goStar}>
          <Icon name="star" size={18} />
          去 GitHub 点个 Star
          <Icon name="arrowUpRight" size={16} />
        </button>

        <div className="star-card__minor">
          <button type="button" className="link-btn" onClick={onStarred}>
            已经点过啦
          </button>
          <span aria-hidden="true">·</span>
          <button type="button" className="link-btn" onClick={onLater}>
            下次一定
          </button>
        </div>

        <p className="star-card__fine">不会自动打开网页，只有你点上面的按钮才会跳到 GitHub。</p>
      </div>
    </div>
  );
}
