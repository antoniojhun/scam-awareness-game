import i18next from 'i18next';
import type { HelpContact } from '../contracts/content';
import { useNamespaceText } from '../i18n';
import StepHeading from './StepHeading';
import './screens.css';

/** The ISO check date shown the way the reader's language writes dates (e.g. "27 December 2026"). */
function readableDate(iso: string): string {
  const when = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(when.getTime())) return iso;
  return new Intl.DateTimeFormat(i18next.language, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(when);
}

interface HelpProps {
  readonly contacts: readonly HelpContact[];
  readonly onClose: () => void;
  readonly onAbout: () => void;
}

/** Real help. Plain on purpose, so nobody takes it for part of the game. */
export default function Help({ contacts, onClose, onAbout }: HelpProps) {
  const t = useNamespaceText('help');
  const tAbout = useNamespaceText('about');
  const close = (
    <button type="button" onClick={onClose}>
      <span aria-hidden="true">✕ </span>
      {t('close')}
    </button>
  );

  return (
    <main className="screen help">
      {close}
      <StepHeading>{t('heading')}</StepHeading>
      <p>
        <strong>{t('intro')}</strong>
      </p>
      <p>{t('urgent')}</p>
      {contacts.length === 0 ? (
        <p>{t('none')}</p>
      ) : (
        <ul className="plain-list">
          {contacts.map((contact) => (
            <li key={contact.id} className="contact">
              <h2>{contact.name}</h2>
              <p>{contact.purpose}</p>
              {contact.phone && (
                <p>
                  {t('call')}:{' '}
                  <a className="contact-link phone" href={`tel:${contact.phone.replace(/[^+\d]/g, '')}`}>
                    {contact.phone}
                  </a>
                </p>
              )}
              {contact.url && (
                <p>
                  {t('website')}:{' '}
                  <a className="contact-link" href={contact.url} target="_blank" rel="noreferrer">
                    {contact.url.replace(/^https:\/\//, '').replace(/\/$/, '')}
                  </a>
                </p>
              )}
              <p className="checked">
                {t('checked')} <time dateTime={contact.checkedOn}>{readableDate(contact.checkedOn)}</time>
              </p>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="about-link" onClick={onAbout}>
        {tAbout('link')}
      </button>
      {close}
    </main>
  );
}
