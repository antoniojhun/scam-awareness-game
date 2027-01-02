import { Fragment, useEffect, useId, useRef, type ReactNode } from 'react';
import type { QrScene, Spot, SpotKind } from '../../contracts/content';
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
  const link = spot('link');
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
  const isQr = message.channel === 'qr';
  const isCall = message.channel === 'call';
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
        ) : isQr ? (
          <div className="notice">
            <p className="scanned-where">{channel}: {message.sentAt}</p>
            <div className="notice-head">{senderShown}</div>
            {link ? (
              <button
                type="button"
                {...spotProps(link, 'qr-tap')}
                disabled={!usable(link)}
                onClick={() => look('link')}
              >
                <span className="visually-hidden">{link.label}</span>
                <ScannedScene scene={message.scene} />
              </button>
            ) : (
              <ScannedScene scene={message.scene} />
            )}
            {parts.map((part) => (
              <p className="notice-text" key={part.start}>
                {part.pieces}
              </p>
            ))}
          </div>
        ) : isCall ? (
          // A picture of a call, not a way to answer one: no reply box, back arrow or call buttons.
          <div className="device call">
            <div className="call-head">
              <Contact />
              {senderShown}
              <p className="sent-at">
                {channel}
                <br />
                {message.sentAt}
              </p>
            </div>
            <div className="call-words">
              {parts.map((part) => (
                <p key={part.start}>{part.pieces}</p>
              ))}
            </div>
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
        {isQr && note(link)}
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

/** The QR pattern itself (finders + modules), drawn on a 48x48 grid over a white panel. */
function QrPattern() {
  return (
    <>
      <g fill="#1b1430">
        <rect x="6" y="6" width="12" height="12" />
        <rect x="30" y="6" width="12" height="12" />
        <rect x="6" y="30" width="12" height="12" />
      </g>
      <g fill="#fdfdfb">
        <rect x="8" y="8" width="8" height="8" />
        <rect x="32" y="8" width="8" height="8" />
        <rect x="8" y="32" width="8" height="8" />
      </g>
      <g fill="#1b1430">
        <rect x="10" y="10" width="4" height="4" />
        <rect x="34" y="10" width="4" height="4" />
        <rect x="10" y="34" width="4" height="4" />
        <rect x="22" y="8" width="3" height="3" />
        <rect x="24" y="13" width="3" height="3" />
        <rect x="21" y="18" width="3" height="3" />
        <rect x="27" y="20" width="3" height="3" />
        <rect x="33" y="26" width="3" height="3" />
        <rect x="39" y="22" width="3" height="3" />
        <rect x="24" y="30" width="3" height="3" />
        <rect x="30" y="33" width="3" height="3" />
        <rect x="36" y="31" width="3" height="3" />
        <rect x="39" y="37" width="3" height="3" />
        <rect x="22" y="39" width="3" height="3" />
        <rect x="30" y="39" width="3" height="3" />
        <rect x="8" y="22" width="3" height="3" />
        <rect x="13" y="25" width="3" height="3" />
      </g>
    </>
  );
}

/** A plain stylised QR code, used as a fallback when no scene is set. */
function QrGlyph() {
  return (
    <svg className="qr-code" viewBox="0 0 48 48" width="128" height="128" aria-hidden="true">
      <rect width="48" height="48" rx="4" fill="#fdfdfb" />
      <QrPattern />
    </svg>
  );
}

/** A QR sticker on a parking meter. */
function MeterScene() {
  return (
    <svg className="qr-scene" viewBox="0 0 140 150" width="150" height="150" aria-hidden="true">
      <rect x="52" y="142" width="36" height="8" rx="3" fill="#3b4250" />
      <rect x="62" y="96" width="16" height="48" fill="#5b6472" />
      <rect x="26" y="6" width="88" height="98" rx="10" fill="#2f3b57" />
      <rect x="26" y="20" width="88" height="5" fill="#ffd23f" />
      <rect x="46" y="34" width="48" height="48" rx="4" fill="#fdfdfb" />
      <g transform="translate(46 34)">
        <QrPattern />
      </g>
      <rect x="60" y="90" width="20" height="5" rx="2" fill="#8fa0c4" />
    </svg>
  );
}

/** A card with a QR, sitting in a letterbox. */
function LetterboxScene() {
  return (
    <svg className="qr-scene" viewBox="0 0 140 150" width="150" height="150" aria-hidden="true">
      <rect x="18" y="80" width="104" height="56" rx="8" fill="#6b5a3f" />
      <rect x="18" y="80" width="104" height="12" rx="6" fill="#7d6a4a" />
      <rect x="34" y="100" width="72" height="7" rx="3" fill="#3a2f20" />
      <rect x="34" y="18" width="72" height="74" rx="4" fill="#fffdf5" stroke="#d9d2bd" strokeWidth="1.5" />
      <rect x="44" y="24" width="48" height="48" rx="3" fill="#fdfdfb" />
      <g transform="translate(44 24)">
        <QrPattern />
      </g>
      <rect x="44" y="78" width="52" height="4" rx="2" fill="#d7d2c4" />
    </svg>
  );
}

/** A council parking sign with a QR panel. */
function SignScene() {
  return (
    <svg className="qr-scene" viewBox="0 0 140 150" width="150" height="150" aria-hidden="true">
      <rect x="52" y="144" width="36" height="6" rx="3" fill="#3b4250" />
      <rect x="64" y="72" width="12" height="74" fill="#5b6472" />
      <rect x="20" y="8" width="100" height="74" rx="6" fill="#2f6b4f" />
      <rect x="28" y="20" width="22" height="26" rx="3" fill="#ffffff" />
      <text x="39" y="40" fontSize="20" fontWeight="700" fill="#2f6b4f" textAnchor="middle" fontFamily="system-ui">
        P
      </text>
      <rect x="58" y="16" width="48" height="48" rx="4" fill="#fdfdfb" />
      <g transform="translate(58 16)">
        <QrPattern />
      </g>
    </svg>
  );
}

/** Pictures where the QR code sits, so the scene reads as a real-world object, not a message. */
function ScannedScene({ scene }: { scene?: QrScene }) {
  switch (scene) {
    case 'parking-meter':
      return <MeterScene />;
    case 'parking-sign':
      return <SignScene />;
    case 'letterbox':
      return <LetterboxScene />;
    default:
      return <QrGlyph />;
  }
}
