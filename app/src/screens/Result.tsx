import type { SummaryStepProps } from '../contracts/game';
import { useNamespaceText } from '../i18n';
import StepHeading from './StepHeading';
import Visitor from './mission/Visitor';
import './screens.css';

interface ResultProps extends SummaryStepProps {
  readonly onSeeAvatar: () => void;
  readonly onPlayNext?: () => void;
  readonly onPlayAgain?: () => void;
}

export default function Result({
  step,
  session,
  messages,
  reward,
  onAction,
  onSeeAvatar,
  onPlayNext,
  onPlayAgain,
}: ResultProps) {
  const t = useNamespaceText('result');
  const avatar = useNamespaceText('avatar');
  const mission = useNamespaceText('mission');
  const tricksters = messages.filter((message) => message.trickster !== undefined);
  // The line-up and the recap share one gate: both belong to a trickster round and neither
  // fits the "I clicked it" recovery ending. Naming it once keeps the two from drifting apart.
  const hasTricksters = tricksters.length > 0;

  return (
    <section className="result">
      <StepHeading>{step.title}</StepHeading>
      {messages.length > 0 && (
        <p className="score">
          {session.spotOns > 0
            ? t('score')
                .replace('{hits}', String(session.spotOns))
                .replace('{total}', String(messages.length))
            : t('scoreZero')}
        </p>
      )}
      {hasTricksters && (
        <>
          <h2>{t('lineUp')}</h2>
          <ul className="line-up">
            {tricksters.map((message) => (
              <li key={message.id}>
                <Visitor costume={message.costume} unmasked={message.trickster} mood="puzzled" />
                <span aria-hidden="true">
                  {mission('unmaskedAlt')
                    .replace('{animal}', mission(`animal.${message.trickster}`))
                    .replace('{costume}', mission(`costume.${message.costume}`))}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="panel takeaway">
        <h2>{t('remember')}</h2>
        <p>{step.takeaway}</p>
      </div>
      {hasTricksters && (
        <div className="panel recap">
          <h2>{t('recapTitle')}</h2>
          <ul className="recap-list">
            <li>{t('recapLinks')}</li>
            <li>{t('recapCompany')}</li>
            <li>{t('recapDates')}</li>
          </ul>
        </div>
      )}
      {reward && (
        <div className="panel reward">
          <span className="reward-star" aria-hidden="true">
            ★
          </span>
          <p>
            {t(reward.kind === 'avatar' ? 'reward' : 'achievement')}
            <strong>{avatar(`item.${reward.id}`)}</strong>
          </p>
        </div>
      )}
      <div className="actions">
        {onPlayNext && (
          <button type="button" className="primary" onClick={onPlayNext}>
            {t('next')}
          </button>
        )}
        {onPlayAgain && (
          <button type="button" className={onPlayNext ? '' : 'primary'} onClick={onPlayAgain}>
            {t('playAgain')}
          </button>
        )}
        <button
          type="button"
          className={onPlayNext || onPlayAgain ? '' : 'primary'}
          onClick={onSeeAvatar}
        >
          {t('avatar')}
        </button>
        <button type="button" onClick={() => onAction({ type: 'continue' })}>
          {t('done')}
        </button>
      </div>
    </section>
  );
}
