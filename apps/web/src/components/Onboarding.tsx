import { useMemo, useState } from 'react';
import type { Snapshot } from '../types';
import { addDays, dateInputToBaseline, isMemeAfter, toDateInputValue } from '../lib/date';
import { countTopicSteps, getMissedTopics } from '../lib/digest';
import { Icon } from './Icons';

interface OnboardingProps {
  snapshot: Snapshot;
  onDone: (baseline: Date) => void;
}

const QUICK = [
  { days: 7, label: '一周前', sub: '住校一周' },
  { days: 14, label: '两周前', sub: '两周回一次家' },
  { days: 30, label: '一个月前', sub: '月假 / 月休' },
];

function endOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

export function Onboarding({ snapshot, onDone }: OnboardingProps) {
  const now = useMemo(() => new Date(), []);
  const [days, setDays] = useState<number | 'custom'>(7);
  const [customDate, setCustomDate] = useState(toDateInputValue(addDays(now, -7)));

  const baseline = useMemo(() => {
    if (days === 'custom') {
      return dateInputToBaseline(customDate) || endOfDay(addDays(now, -7));
    }
    return endOfDay(addDays(now, -days));
  }, [days, customDate, now]);

  const preview = useMemo(() => {
    const memes = snapshot.memes.filter((m) => isMemeAfter(m, baseline, now)).length;
    // 与一键补课口径一致：热榜每平台只取 TOP4，不承诺刷完全部热榜
    const topics = countTopicSteps(getMissedTopics(snapshot, baseline));
    return { memes, topics };
  }, [snapshot, baseline, now]);

  return (
    <div className="onboarding" role="dialog" aria-modal="true" aria-label="设置断网起点">
      <div className="onboarding__card">
        <div className="onboarding__brand">
          <div className="onboarding__logo">
            <img src="./favicon.svg" alt="" width={64} height={64} />
            <div>
              <strong>补浪</strong>
              <span>BULANG · 冲浪补课站</span>
            </div>
          </div>
          <h1>
            住校断网，
            <br />
            回家
            <em>一键补课</em>。
          </h1>
          <p className="onboarding__lead">
            每周、每月、每季、每年的网络热梗，加上六个平台的实时热榜。按平台点一下，直接跳过去看原帖。
          </p>
          <ul className="onboarding__points">
            <li>
              <span>01</span> 先对表：你从哪天开始断网
            </li>
            <li>
              <span>02</span> 一键补课：只补你错过的
            </li>
            <li>
              <span>03</span> 按平台跳转：去原平台看热闹
            </li>
          </ul>
          <div className="onboarding__sticker">5G 冲浪 · 十分钟速成</div>
        </div>

        <div className="onboarding__body">
          <span className="eyebrow">STEP 01 / 先对个表</span>
          <h2>你从哪天开始断网的？</h2>
          <p className="onboarding__desc">
            选你上次返校（或上次退出补浪）的日期。我们只补这之后发生的事，不拿旧闻占你时间。
          </p>

          <div className="quick-grid">
            {QUICK.map((q) => (
              <button
                key={q.days}
                type="button"
                className={`quick-option ${days === q.days ? 'is-active' : ''}`}
                onClick={() => setDays(q.days)}
              >
                <b>{q.label}</b>
                <span>{q.sub}</span>
              </button>
            ))}
            <label className={`quick-option quick-option--custom ${days === 'custom' ? 'is-active' : ''}`}>
              <b>自定义</b>
              <input
                type="date"
                value={customDate}
                max={toDateInputValue(now)}
                onChange={(e) => {
                  setCustomDate(e.target.value);
                  setDays('custom');
                }}
                onClick={() => setDays('custom')}
                aria-label="选择断网开始日期"
              />
            </label>
          </div>

          <div className="onboarding__preview">
            <span className="onboarding__preview-label">对表结果</span>
            <div className="onboarding__preview-nums">
              <div>
                <b>{preview.memes}</b>
                <span>个新梗</span>
              </div>
              <i>+</i>
              <div>
                <b>{preview.topics}</b>
                <span>条平台热榜（每平台 TOP4）</span>
              </div>
            </div>
            <p>
              断网起点：{baseline.getFullYear()}年{baseline.getMonth() + 1}月{baseline.getDate()}日
            </p>
          </div>

          <button type="button" className="btn btn--primary btn--lg btn--block" onClick={() => onDone(baseline)}>
            开始补课
            <Icon name="arrowRight" size={20} />
          </button>
          <p className="onboarding__note">
            <Icon name="info" size={14} /> 记录只保存在这台设备上，不上传、不注册。之后随时能在「补课」页修改断网起点。
          </p>
        </div>
      </div>
    </div>
  );
}
