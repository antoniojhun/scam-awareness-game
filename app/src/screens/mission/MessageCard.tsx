import { Fragment, useEffect, useId, useRef, type ReactNode } from 'react';
import type { Spot, SpotKind } from '../../contracts/content';
import type { MessageStepProps } from '../../contracts/game';
import { useNamespaceText } from '../../i18n';
import { reveal } from '../reveal';
import '../screens.css';

/** The message as a phone or inbox would show it, with its parts to look at. */
export default function MessageCard({ step, session, onAction }: MessageStepProps) {
  const t = useNamespaceText('mission');
  const id = useId();
  const { message } = step;
  const spot = (kind: SpotKind) => message.spots.find((item) => item.kind === kind);
  const sender = spot('sender');
  const knownFact = spot('known-fact');
  const pressure = spot('pressure');
  const open = session.phase === 'deciding' || session.phase === 'reacting';

  const notes = useRef(new Map<SpotKind, HTMLElement>());
  const breath = useRef<HTMLDivElement>(null);
  const seen = useRef({ count: session.inspected.length, paused: session.paused });

  // Move focus to whatever just appeared.
  useEffect(() => {
    const before = seen.current;
    seen.current = { count: session.inspected.length, paused: session.paused };
    if (session.paused && !before.paused) reveal(breath.current);
    else if (session.inspected.length > before.count) {
      const newest = session.inspected.at(-1);
      if (newest) reveal(notes.current.get(newest));
    }
  }, [session.inspected, session.paused]);

  const look = (kind: SpotKind) => {
    if (session.inspected.includes(kind)) reveal(notes.current.get(kind));
    else onAction({ type: 'inspect', spot: kind });
  };

  const spotProps = (item: Spot, style: string) => ({
    className: `spot ${style}`,
    'aria-expanded': session.inspected.includes(item.kind),
  });
  const usable = (item: Spot) => open || session.inspected.includes(item.kind);

  const spotButton = (item: Spot, style: string, shown: ReactNode) => (
    <button
      type="button"
      {...spotProps(item, style)}
      disabled={!usable(item)}
      onClick={() => look(item.kind)}
    >
      <span className="visually-hidden">{item.label}: </span>
      {shown}
    </button>
  );

  // A real button cannot wrap mid-sentence, so words inside a message use this instead.
  const spotWords = (item: Spot, style: string, shown: string) => (
    <span
      role="button"
      {...spotProps(item, style)}
      tabIndex={usable(item) ? 0 : -1}
      aria-disabled={!usable(item)}
      onClick={() => usable(item) && look(item.kind)}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        if (usable(item)) look(item.kind);
      }}
    >
      <span className="visually-hidden">{item.label}: </span>
      {shown}
    </span>
  );

  const note = (item: Spot | undefined) =>
    item && session.inspected.includes(item.kind) ? (
      <div
        className="spot-note"
        tabIndex={-1}
        ref={(node) => {
          if (node) notes.current.set(item.kind, node);
          else notes.current.delete(item.kind);
        }}
      >
        <strong>{item.label}</strong>
        <span>{item.note}</span>
      </div>
    ) : null;

  const quoted = message.spots
    .flatMap((item) => {
      const words = item.kind === 'link' ? message.linkText : item.quote;
      return words === undefined ? [] : [{ item, words, start: message.body.indexOf(words) }];
    })
    .sort((a, b) => a.start - b.start);

  const isEmail = message.channel === 'email';
  let position = 0;
  const parts = message.body.split('\n\n').map((text) => {
    const start = position;
    position += text.length + 2;
    let end = start;
    const pieces: ReactNode[] = [];
    for (const { item, words, start: at } of quoted) {
      if (at < start || at >= start + text.length) continue;
      pieces.push(message.body.slice(end, at));
      const isLink = item.kind === 'link';
      pieces.push(
        <Fragment key={item.kind}>
          {isLink && isEmail
            ? spotButton(item, 'mail-button', words)
            : spotWords(item, isLink ? 'spot-link' : 'spot-words', words)}
        </Fragment>,
      );
      end = at + words.length;
    }
    pieces.push(message.body.slice(end, start + text.length));
    return { start, pieces };
  });

  const from = (
    <span className="from">
      <strong>{message.sender}</strong>
      {message.address !== undefined && <span className="address">&lt;{message.address}&gt;</span>}
    </span>
  );
  const senderShown = sender ? (
    spotButton(sender, 'spot-sender', from)
  ) : (
    <div className="spot-sender">
      <span className="visually-hidden">{t('from')} </span>
      {from}
    </div>
  );
  const channel = <span id={`${id}-channel`}>{t(`channel.${message.channel}`)}</span>;

  return (
    <div className="message-area">
      <article className="message" aria-labelledby={`${id}-practice ${id}-channel`}>
        <p className="practice" id={`${id}-practice`}>
          <span aria-hidden="true">{t('practice')}</span>
          <span className="visually-hidden">{t('practiceNote')}</span>
        </p>
        {isEmail ? (
          <div className="device mail">
            <p className="device-bar">
              <BackArrow />
              {channel}
            </p>
            <p className="mail-subject">{message.subject}</p>
            <div className="mail-from">
              <Contact />
              {senderShown}
            </div>
            <p className="sent-at">{message.sentAt}</p>
            {parts.map((part) => (
              <p className="mail-text" key={part.start}>
                {part.pieces}
              </p>
            ))}
          </div>
        ) : (
          <div className="device chat">
            <div className="device-bar">
              <BackArrow />
              <div className="chat-contact">
                <Contact />
                {senderShown}
              </div>
            </div>
            <p className="sent-at">
              {channel}
              <br />
              {message.sentAt}
            </p>
            {parts.map((part) => (
              <p className="chat-bubble" key={part.start}>
                {part.pieces}
              </p>
            ))}
            <div className="chat-reply" aria-hidden="true">
              <span />
            </div>
          </div>
        )}
        <p className="message-hint">{t('lookHint')}</p>
        {note(sender)}
        {quoted.map((part) => (
          <Fragment key={part.item.kind}>{note(part.item)}</Fragment>
        ))}
      </article>

      {pressure && session.phase === 'deciding' && !session.paused && (
        <button type="button" className="breathe" onClick={() => onAction({ type: 'pause' })}>
          <span aria-hidden="true">🌬️ </span>
          {t('breathe')}
        </button>
      )}
      {session.paused && (
        <div className="breath" tabIndex={-1} ref={breath}>
          <strong>
            <span aria-hidden="true">🌬️ </span>
            {t('breathed')}
          </strong>
          <span>{message.pauseReaction}</span>
        </div>
      )}

      {knownFact && (
        <div className="known-fact">
          <button
            type="button"
            className="object"
            disabled={!open && !session.inspected.includes('known-fact')}
            aria-expanded={session.inspected.includes('known-fact')}
            onClick={() => look('known-fact')}
          >
            <span aria-hidden="true">📌 </span>
            {knownFact.label}
          </button>
          {note(knownFact)}
        </div>
      )}
    </div>
  );
}

function BackArrow() {
  return (
    <svg className="back-arrow" viewBox="0 0 12 20" aria-hidden="true">
      <path d="M10 2 2 10l8 8" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

function Contact() {
  return (
    <svg className="contact-photo" viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="20" fill="#8e93a3" />
      <circle cx="20" cy="15.5" r="6.5" fill="#fff" />
      <path d="M8 32q2-9 12-9t12 9a18 18 0 0 1-24 0z" fill="#fff" />
    </svg>
  );
}
