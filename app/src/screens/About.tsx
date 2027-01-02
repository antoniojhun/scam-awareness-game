import { useNamespaceText } from '../i18n';
import StepHeading from './StepHeading';
import './screens.css';

interface AboutProps {
  readonly onClose: () => void;
  readonly onRealHelp: () => void;
}

/** Explains the game to players and institutions. Not real help — that is the Help screen. */
export default function About({ onClose, onRealHelp }: AboutProps) {
  const t = useNamespaceText('about');
  const close = (
    <button type="button" onClick={onClose}>
      <span aria-hidden="true">✕ </span>
      {t('close')}
    </button>
  );

  return (
    <main className="screen about">
      {close}
      <StepHeading>{t('heading')}</StepHeading>
      <p>
        <strong>{t('forEducators')}</strong>
      </p>
      <p>{t('what')}</p>
      <p>{t('who')}</p>
      <p>{t('noData')}</p>
      <p>{t('howToRun')}</p>
      <p>{t('realHelp')}</p>
      <button type="button" className="primary" onClick={onRealHelp}>
        {t('realHelpCta')}
      </button>
      {close}
    </main>
  );
}
