import { useEffect, useRef } from 'react';
import type { Decision as Choice } from '../../contracts/content';
import type { MessageStepProps } from '../../contracts/game';
import { useNamespaceText } from '../../i18n';
import { reveal } from '../reveal';
import '../screens.css';

const choices: readonly { decision: Choice; key: string; icon: string }[] = [
  { decision: 'safe', key: 'trust', icon: '🚪' },
  { decision: 'scam', key: 'dodge', icon: '↪️' },
  { decision: 'check-first', key: 'check', icon: '🔎' },
];

/** The three choices, and the ways to check. */
export default function Decision({ step, session, onAction }: MessageStepProps) {
  const t = useNamespaceText('mission');
  const { message } = step;
  const checks = message.checks ?? [];
  const used = session.usedCheckIds.flatMap((id) => checks.filter((check) => check.id === id));
  const checking = session.phase === 'checking';

  const heading = useRef<HTMLHeadingElement>(null);
  const checkHeading = useRef<HTMLHeadingElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const results = useRef(new Map<string, HTMLElement>());
  const before = useRef({
    phase: session.phase,
    used: session.usedCheckIds.length,
    chose: session.choseToCheck,
  });

  useEffect(() => {
    const last = before.current;
    before.current = {
      phase: session.phase,
      used: session.usedCheckIds.length,
      chose: session.choseToCheck,
    };
    if (session.phase === 'checking' && last.phase !== 'checking') reveal(checkHeading.current);
    else if (session.usedCheckIds.length > last.used) {
      reveal(results.current.get(session.usedCheckIds.at(-1) ?? ''));
    } else if (session.phase === 'deciding' && last.phase === 'checking') reveal(heading.current);
    else if (session.choseToCheck && !last.chose) reveal(tip.current);
  }, [session.phase, session.usedCheckIds, session.choseToCheck]);

  const result = (check: (typeof checks)[number]) => (
    <div
      className="check-result"
      tabIndex={-1}
      ref={(node) => {
        if (node) results.current.set(check.id, node);
        else results.current.delete(check.id);
      }}
    >
      <span>{check.result}</span>
      <small>
        <span aria-hidden="true">{check.independent ? '✓ ' : '↩ '}</span>
        {t(check.independent ? 'independent' : 'fromMessage')}
      </small>
    </div>
  );

  if (checking) {
    return (
      <section className="panel checking">
        <h2 ref={checkHeading} tabIndex={-1}>
          {t('checkHeading')}
        </h2>
        <p className="visitor-line">{message.reactions['check-first']}</p>
        <p>{t('checkIntro')}</p>
        <ul className="plain-list">
          {checks.map((check) => (
            <li key={check.id}>
              <button
                type="button"
                className="wide"
                aria-expanded={session.usedCheckIds.includes(check.id)}
                onClick={() => {
                  if (session.usedCheckIds.includes(check.id)) reveal(results.current.get(check.id));
                  else onAction({ type: 'use-check', checkId: check.id });
                }}
              >
                {check.label}
              </button>
              {session.usedCheckIds.includes(check.id) && result(check)}
            </li>
          ))}
        </ul>
        <button type="button" className="primary" onClick={() => onAction({ type: 'finish-checking' })}>
          {t('doneChecking')}
        </button>
      </section>
    );
  }

  return (
    <section className="decision">
      {used.length > 0 && (
        <div className="panel">
          <h2>{t('found')}</h2>
          <ul className="plain-list">
            {used.map((check) => (
              <li key={check.id}>
                <strong>{check.label}</strong>
                {result(check)}
              </li>
            ))}
          </ul>
          <p>{t('stuck')}</p>
        </div>
      )}
      {session.choseToCheck && checks.length === 0 && (
        <div className="panel good" tabIndex={-1} ref={tip}>
          <strong>
            <span aria-hidden="true">✓ </span>
            {t('goodIdea')}
          </strong>
          <p className="visitor-line">{message.reactions['check-first']}</p>
        </div>
      )}
      <h2 ref={heading} tabIndex={-1}>
        {t('choose')}
      </h2>
      <div className="choices">
        {choices.map(({ decision, key, icon }) => (
          <button
            key={decision}
            type="button"
            className="choice"
            onClick={() => {
              if (decision === 'check-first' && session.choseToCheck) reveal(tip.current);
              onAction({ type: 'decide', decision });
            }}
          >
            <span className="choice-icon" aria-hidden="true">
              {icon}
            </span>
            <span>{t(key)}</span>
            <small>{t(`${key}Hint`)}</small>
          </button>
        ))}
      </div>
    </section>
  );
}
