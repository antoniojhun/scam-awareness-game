import { useEffect, useRef, useState } from 'react';
import type { StoryStepProps } from '../../contracts/game';
import { useNamespaceText } from '../../i18n';
import StepHeading from '../StepHeading';
import { reveal } from '../reveal';
import '../screens.css';

export default function StoryStep({ step, session, onAction }: StoryStepProps) {
  const t = useNamespaceText('mission');
  const effect = useRef<HTMLHeadingElement>(null);
  const [last, setLast] = useState({ phase: session.phase, retries: 0 });
  const outcome = session.phase === 'reacting' ? session.outcome : null;
  const chosen =
    outcome?.kind === 'story-choice'
      ? step.choices.find((choice) => choice.id === outcome.choiceId)
      : undefined;
  if (last.phase !== session.phase) {
    const retried = session.phase === 'deciding';
    setLast({ phase: session.phase, retries: last.retries + (retried ? 1 : 0) });
  }

  useEffect(() => {
    if (chosen) reveal(effect.current);
  }, [chosen]);

  return (
    <section className="story">
      <StepHeading focusKey={last.retries}>{t('storyHeading')}</StepHeading>
      <p className="panel situation">{step.situation}</p>
      {chosen ? (
        <div className={chosen.helpful ? 'panel good' : 'panel care'}>
          <h2 ref={effect} tabIndex={-1}>
            <span aria-hidden="true">{chosen.helpful ? '★ ' : '💡 '}</span>
            {t(chosen.helpful ? 'helps' : 'helpsLess')}
          </h2>
          <p>
            <strong>{t('youChose')}:</strong> {chosen.label}
          </p>
          <p>{chosen.effect}</p>
          <div className="actions">
            <button type="button" onClick={() => onAction({ type: 'retry' })}>
              <span aria-hidden="true">↺ </span>
              {t('tryAnother')}
            </button>
            <button type="button" className="primary" onClick={() => onAction({ type: 'continue' })}>
              {t('carryOn')}
              <span aria-hidden="true"> →</span>
            </button>
          </div>
        </div>
      ) : (
        <ul className="plain-list">
          {step.choices.map((choice) => (
            <li key={choice.id}>
              <button
                type="button"
                className="wide"
                onClick={() => onAction({ type: 'choose', choiceId: choice.id })}
              >
                {choice.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
