import type { ReactNode } from 'react';
import type { Costume, Trickster } from '../../contracts/content';
import { useNamespaceText } from '../../i18n';
import '../screens.css';

interface VisitorProps {
  readonly costume: Costume;
  /** Pass only after the final choice. Its absence keeps every visitor alike. */
  readonly unmasked?: Trickster | undefined;
  readonly mood?: 'waiting' | 'breathing' | 'happy' | 'dancing' | 'puzzled';
}

const coats: Record<Costume, string> = {
  courier: '#2f7f8f',
  receptionist: '#7a5ab8',
  'prize-host': '#b8487a',
  relative: '#c4632d',
  librarian: '#4f7a46',
  banker: '#3f4f86',
  'support-agent': '#8a6a1f',
  'parking-officer': '#2f3b57',
  tradie: '#5c6470',
  recruiter: '#a33b3b',
};

/** A paper-cut visitor on the doorstep. */
export default function Visitor({ costume, unmasked, mood = 'waiting' }: VisitorProps) {
  const t = useNamespaceText('mission');
  const dressed = t(`costume.${costume}`);
  const label = unmasked
    ? t('unmaskedAlt').replace('{animal}', t(`animal.${unmasked}`)).replace('{costume}', dressed)
    : t('visitorAlt').replace('{costume}', dressed);
  const { hat, worn } = outfit(costume);

  return (
    <svg className={`visitor visitor-${mood}`} viewBox="0 0 240 200" role="img" aria-label={label}>
      <rect width="240" height="200" rx="18" fill="var(--dusk)" />
      <path d="M62 200V44a58 34 0 0 1 116 0v156z" fill="var(--dusk-deep)" />
      <path d="M62 200V44a58 34 0 0 1 116 0v156" fill="none" stroke="var(--paper)" strokeWidth="6" />
      <circle cx="207" cy="52" r="24" fill="var(--lamp)" opacity="0.25" />
      <path d="M197 40h20l-4 24h-12z" fill="var(--lamp)" />
      <path d="M0 182h240v18H0z" fill="var(--ink-soft)" />
      <g className="visitor-figure">
        <path d="M76 190q2-72 44-72t44 72z" fill={coats[costume]} />
        {unmasked ? <AnimalHead animal={unmasked} /> : <PaperHead />}
        <Face animal={unmasked} mood={mood} />
        {worn}
        <g className="visitor-hat">{hat}</g>
      </g>
    </svg>
  );
}

function PaperHead() {
  return <circle cx="120" cy="92" r="32" fill="#f3ecff" />;
}

function AnimalHead({ animal }: { readonly animal: Trickster }) {
  if (animal === 'fox') {
    return (
      <g>
        <path d="M88 84 76 40l34 22zM152 84l12-44-34 22z" fill="#e8772e" />
        <circle cx="120" cy="92" r="32" fill="#e8772e" />
        <path d="M89 98q18 0 31 30 13-30 31-30-6 27-31 30-25-3-31-30z" fill="#fff8ec" />
      </g>
    );
  }
  if (animal === 'magpie') {
    return (
      <g>
        <circle cx="120" cy="92" r="32" fill="#1f1b2e" stroke="#fff8ec" strokeWidth="3" />
        <path d="M91 104q29 30 58 0-6 24-29 24t-29-24z" fill="#fff8ec" />
      </g>
    );
  }
  if (animal === 'quokka') {
    return (
      <g>
        <circle cx="99" cy="72" r="11" fill="#9c6b3f" />
        <circle cx="141" cy="72" r="11" fill="#9c6b3f" />
        <circle cx="120" cy="92" r="32" fill="#b07d46" />
        <path d="M104 104q16 12 32 0-5 15-16 15t-16-15z" fill="#f2e2c6" />
      </g>
    );
  }
  return (
    <g>
      <circle cx="90" cy="68" r="14" fill="#9b98a8" />
      <circle cx="150" cy="68" r="14" fill="#9b98a8" />
      <circle cx="120" cy="92" r="32" fill="#b9b6c4" />
      <path d="M90 88q15-12 30 2 15-14 30-2-4 18-18 14l-12-6-12 6q-14 4-18-14z" fill="#35313f" />
    </g>
  );
}

function Face({ animal, mood }: { readonly animal?: Trickster | undefined; readonly mood: string }) {
  const eye = animal === 'magpie' || animal === 'raccoon' ? '#fff8ec' : 'var(--ink)';
  return (
    <g>
      <circle cx="108" cy="90" r="4" fill={eye} />
      <circle cx="132" cy="90" r="4" fill={eye} />
      {animal === 'magpie' ? (
        <path d="M110 99h20l-10 20z" fill="#ffc857" />
      ) : (
        <>
          {animal && <path d="M113 102h14l-7 7z" fill="#2b2140" />}
          <path
            d={
              mood === 'happy' || mood === 'dancing'
                ? 'M108 112q12 12 24 0'
                : mood === 'puzzled'
                  ? 'M110 117q10-7 20 0'
                  : 'M111 114h18'
            }
            fill="none"
            stroke="#2b2140"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </>
      )}
    </g>
  );
}

function outfit(costume: Costume): { hat?: ReactNode; worn: ReactNode } {
  switch (costume) {
    case 'courier':
      return {
        hat: (
          <>
            <path d="M92 70q2-26 28-26t28 26z" fill="#1f5964" />
            <path d="M118 66h42v7h-42z" fill="#1f5964" />
          </>
        ),
        worn: (
          <>
            <path d="M98 146h44v34H98z" fill="#d9a066" />
            <path d="M116 146h8v34h-8z" fill="#fff0d6" />
          </>
        ),
      };
    case 'receptionist':
      return {
        hat: (
          <>
            <path d="M94 68q26-30 52 0z" fill="#4e3585" />
          </>
        ),
        worn: (
          <>
            <circle cx="108" cy="90" r="9" fill="none" stroke="#2b2140" strokeWidth="2.5" />
            <circle cx="132" cy="90" r="9" fill="none" stroke="#2b2140" strokeWidth="2.5" />
            <path d="M100 144h40v36h-40z" fill="#fff8ec" />
            <path d="M110 140h20v8h-20zM108 158h24v3h-24zM108 167h24v3h-24z" fill="#57496f" />
          </>
        ),
      };
    case 'prize-host':
      return {
        hat: (
          <>
            <path d="M100 26h40v40h-40z" fill="#8f3560" />
            <path d="M86 64h68v8H86z" fill="#8f3560" />
            <path d="M100 52h40v8h-40z" fill="#ffc857" />
          </>
        ),
        worn: (
          <>
            <path d="M102 128l18 9 18-9v20l-18-9-18 9z" fill="#ffc857" />
          </>
        ),
      };
    case 'relative':
      return {
        hat: (
          <>
            <path d="M90 74q2-34 30-34t30 34z" fill="#8f3f16" />
            <path d="M88 68h64v10H88z" fill="#ffc857" />
            <circle cx="120" cy="38" r="9" fill="#ffc857" />
          </>
        ),
        worn: (
          <>
            <path d="M94 122q26 14 52 0v14q-26 14-52 0zM132 132h13v36h-13z" fill="#ffc857" />
          </>
        ),
      };
    case 'librarian':
      return {
        // Never green: a green hat is an insult in Chinese.
        hat: (
          <>
            <circle cx="120" cy="50" r="13" fill="#6b4423" />
            <path d="M92 72q28-34 56 0z" fill="#6b4423" />
          </>
        ),
        worn: (
          <>
            <path d="M96 150h48v10H96z" fill="#ffc857" />
            <path d="M100 160h44v10h-44z" fill="#fff8ec" />
            <path d="M94 170h48v10H94z" fill="#e8772e" />
          </>
        ),
      };
    case 'banker':
      return {
        hat: (
          <>
            <path d="M98 66q0-28 22-28t22 28z" fill="#232c52" />
            <path d="M84 64h72v7H84z" fill="#232c52" />
          </>
        ),
        worn: (
          <>
            <path d="M106 126h28l-14 20z" fill="#fff8ec" />
            <path d="M116 136h8l5 36-9 9-9-9z" fill="#ffc857" />
          </>
        ),
      };
    case 'support-agent':
      return {
        worn: (
          <>
            <path d="M86 90q0-38 34-38t34 38" fill="none" stroke="#2b2140" strokeWidth="6" />
            <rect x="79" y="82" width="14" height="24" rx="7" fill="#ffc857" />
            <rect x="147" y="82" width="14" height="24" rx="7" fill="#ffc857" />
            <path d="M86 104q4 22 28 18" fill="none" stroke="#2b2140" strokeWidth="3" />
            <path d="M102 146h36v24h-36z" fill="#fff8ec" />
          </>
        ),
      };
    case 'parking-officer':
      return {
        hat: (
          <>
            <path d="M96 66q0-26 24-26t24 26z" fill="#2f3b57" />
            <path d="M82 64h76v8H82z" fill="#2f3b57" />
            <path d="M84 65h72v3H84z" fill="#ffd23f" />
            <rect x="114" y="46" width="12" height="9" fill="#ffd23f" />
          </>
        ),
        worn: (
          <>
            <path d="M98 146h44v34H98z" fill="#ffd23f" />
            <path d="M116 146h8v34h-8z" fill="#2f3b57" />
            <path d="M98 160h44v4H98z" fill="#eef0f4" />
          </>
        ),
      };
    case 'tradie':
      return {
        // A round hard hat, an orange hi-vis vest and a tool belt.
        hat: (
          <>
            <path d="M92 68q0-32 28-32t28 32z" fill="#f4f1e8" />
            <path d="M84 66h72v7H84z" fill="#f4f1e8" />
            <path d="M115 36h10v30h-10z" fill="#cfc9b8" />
          </>
        ),
        worn: (
          <>
            <path d="M90 136l18-12 12 22 12-22 18 12 4 44H86z" fill="#f2761b" />
            <path d="M88 154h64v6H88z" fill="#eef0f4" />
            <path d="M84 172h72v10H84z" fill="#6b4423" />
            <path d="M94 176h14v16H94zM134 176h10v18h-10z" fill="#8a5a30" />
          </>
        ),
      };
    case 'recruiter':
      return {
        // Neat side-parted hair, glasses, a lanyard and a clipboard.
        hat: <path d="M89 86q-4-38 31-38t31 38q-8-20-22-24-14 12-40 24z" fill="#2b2140" />,
        worn: (
          <>
            <path d="M99 84h18v12H99zM123 84h18v12h-18zM117 88h6" fill="none" stroke="#2b2140" strokeWidth="2.5" />
            <path d="M104 122l16 34 16-34" fill="none" stroke="#7fd0e0" strokeWidth="4" />
            <path d="M112 152h16v14h-16z" fill="#fff8ec" />
            <g transform="rotate(-8 152 164)">
              <path d="M136 144h32v42h-32z" fill="#d9a066" />
              <path d="M140 150h24v32h-24z" fill="#fff8ec" />
              <path d="M146 141h12v7h-12zM144 158h16v3h-16zM144 166h16v3h-16zM144 174h10v3h-10z" fill="#57496f" />
            </g>
          </>
        ),
      };
  }
}
