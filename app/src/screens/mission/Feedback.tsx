import { useEffect, useRef, type ReactNode } from 'react';
import type { MessageStepProps } from '../../contracts/game';
import { useNamespaceText } from '../../i18n';
import { reveal } from '../reveal';
import '../screens.css';

interface FeedbackProps extends MessageStepProps {
  /** The unmasked visitor, repeated here for narrow screens. */
  readonly picture: ReactNode;
  /** False when something other than a visitor comes next. */
  readonly nextIsVisitor?: boolean;
}

/** What happens after a final choice. */
export default function Feedback({ step, session, onAction, picture, nextIsVisitor = true }: FeedbackProps) {
  const t = useNamespaceText('mission');
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => reveal(heading.current), []);

  if (session.phase !== 'reacting' || session.outcome.kind === 'story-choice') return null;
  const { message } = step;
  const { kind } = session.outcome;
  const decision = kind === 'fooled' || kind === 'trusted-genuine' ? 'safe' : 'scam';
  const good = kind === 'spotted-scam' || kind === 'trusted-genuine';

  return (
    <section className="feedback">
      <div className={good ? 'panel good' : 'panel care'}>
        <h2 ref={heading} tabIndex={-1}>
          <span aria-hidden="true">{good ? '★ ' : '💡 '}</span>
          {t(message.trickster ? `outcome.${kind}.${message.trickster}` : `outcome.${kind}`)}
        </h2>
        <div className="feedback-picture" aria-hidden="true">
          {picture}
        </div>
        <p className="bubble">
          <span className="visually-hidden">{t('visitorSays')}: </span>
          {message.reactions[decision]}
        </p>
        <p>
          <strong>{t(message.trickster ? `under.${message.trickster}` : 'real')}</strong>
        </p>
        <h3>{t('why')}</h3>
        <p>{message.explanation}</p>
        {kind === 'fooled' && (
          <>
            <h3>{t('clues')}</h3>
            <ul>
              {message.clues.map((clue) => (
                <li key={clue}>{clue}</li>
              ))}
            </ul>
          </>
        )}
        <div className="actions">
          {!good && (
            <button type="button" onClick={() => onAction({ type: 'retry' })}>
              <span aria-hidden="true">↺ </span>
              {t('again')}
            </button>
          )}
          <button type="button" className="primary" onClick={() => onAction({ type: 'continue' })}>
            {t(nextIsVisitor ? 'next' : 'carryOn')}
            <span aria-hidden="true"> →</span>
          </button>
        </div>
      </div>
    </section>
  );
}
