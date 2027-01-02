import type { Locale } from '../contracts/content';
import { useNamespaceText } from '../i18n';
import StepHeading from './StepHeading';
import './screens.css';

interface WelcomeProps {
  readonly productName: string;
  readonly languages: readonly { readonly locale: Locale; readonly name: string }[];
  readonly locale: Locale;
  readonly onLanguage: (locale: Locale) => void;
  readonly canResume: boolean;
  readonly onPlay: () => void;
  readonly onAbout: () => void;
}

export default function Welcome({
  productName,
  languages,
  locale,
  onLanguage,
  canResume,
  onPlay,
  onAbout,
}: WelcomeProps) {
  const t = useNamespaceText('welcome');
  const tAbout = useNamespaceText('about');
  return (
    <main className="screen welcome">
      <StepHeading>{productName}</StepHeading>
      <svg className="street" viewBox="0 0 320 180" role="img" aria-label={t('picture')}>
        <rect width="320" height="180" rx="18" fill="var(--dusk)" />
        <circle cx="270" cy="36" r="18" fill="var(--paper)" />
        <path d="M0 168V96l40-30 40 30v72zM240 168v-64l40-32 40 32v64z" fill="var(--ink-soft)" />
        <g transform="rotate(8 252 140)">
          <path d="M232 122l-1-24 18 13zM272 122l1-24-18 13z" fill="#e8772e" />
          <path d="M230 122q22-20 44 0-1 20-22 36-21-16-22-36z" fill="#e8772e" />
          <path d="M230 125q14 2 22 22 8-20 22-22-2 18-22 33-20-15-22-33z" fill="#fff8ec" />
          <circle cx="243" cy="124" r="2.8" fill="var(--ink)" />
          <circle cx="261" cy="124" r="2.8" fill="var(--ink)" />
          <path d="M247 149h10l-5 7z" fill="var(--ink)" />
        </g>
        <path d="M90 168V70l70-48 70 48v98z" fill="var(--dusk-deep)" />
        <path d="M80 74l80-56 80 56-8 8-72-50-72 50z" fill="#c4632d" />
        <path d="M136 168v-56a24 24 0 0 1 48 0v56z" fill="var(--lamp)" />
        <circle cx="172" cy="132" r="4" fill="var(--ink)" />
        <path d="M102 92h26v26h-26zM192 92h26v26h-26zM22 108h18v20H22zM278 112h18v20h-18z" fill="var(--lamp)" />
        <path d="M0 166h320v14H0z" fill="#57496f" />
      </svg>
      <p className="tagline">{t('tagline')}</p>
      <p className="rule">{t('rule')}</p>
      {(locale === 'ko' || locale === 'zh-Hans') && (
        <p className="practice-note">{t('practiceNote')}</p>
      )}
      <button type="button" className="primary big" onClick={onPlay}>
        <span aria-hidden="true">▶ </span>
        {t(canResume ? 'resume' : 'play')}
      </button>
      <div className="languages" role="group" aria-label={t('language')}>
        {languages.map((item) => (
          <button
            key={item.locale}
            type="button"
            lang={item.locale}
            aria-pressed={item.locale === locale}
            onClick={() => onLanguage(item.locale)}
          >
            {item.name}
          </button>
        ))}
      </div>
      <button type="button" className="about-link" onClick={onAbout}>
        {tAbout('link')}
      </button>
    </main>
  );
}
