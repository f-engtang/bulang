import { useMemo, useState } from 'react';
import { addDays, dateInputToBaseline, formatDateCN, toDateInputValue } from '../lib/date';
import { Icon } from './Icons';

interface BaselineDialogProps {
  baseline: Date;
  onClose: () => void;
  onSave: (d: Date) => void;
}

function endOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

export function BaselineDialog({ baseline, onClose, onSave }: BaselineDialogProps) {
  const now = useMemo(() => new Date(), []);
  const [value, setValue] = useState(toDateInputValue(baseline));
  const quick = [3, 7, 14, 30];
  const labels: Record<number, string> = { 3: '3 天前', 7: '一周前', 14: '两周前', 30: '一个月前' };

  const save = () => {
    const d = dateInputToBaseline(value);
    if (d) onSave(d);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="修改断网起点" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-card__head">
          <div>
            <span className="eyebrow">RESET BASELINE</span>
            <h3>改断网起点</h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭">
            <Icon name="close" size={20} />
          </button>
        </div>
        <p className="modal-card__desc">从新的起点之后发生的新梗和热榜，会重新算进待补课。</p>
        <div className="modal-quick">
          {quick.map((n) => {
            const d = endOfDay(addDays(now, -n));
            const active = value === toDateInputValue(d);
            return (
              <button
                key={n}
                type="button"
                className={`quick-option quick-option--sm ${active ? 'is-active' : ''}`}
                onClick={() => setValue(toDateInputValue(d))}
              >
                <b>{labels[n]}</b>
                <span>{d.getMonth() + 1}月{d.getDate()}日</span>
              </button>
            );
          })}
        </div>
        <label className="modal-date">
          <span>或者自己选一天</span>
          <input type="date" value={value} max={toDateInputValue(now)} onChange={(e) => setValue(e.target.value)} />
        </label>
        <div className="modal-card__preview">
          新断网起点：<b>{formatDateCN(dateInputToBaseline(value) || baseline)}</b>
        </div>
        <div className="modal-card__actions">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            取消
          </button>
          <button type="button" className="btn btn--primary" onClick={save}>
            <Icon name="check" size={17} /> 保存并重新对表
          </button>
        </div>
      </div>
    </div>
  );
}
