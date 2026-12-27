import { useNamespaceText } from '../i18n';
import './avatar.css';

export const LANTERN_ID = 'street-lantern';

export interface AvatarProps {
  wornRewardIds: readonly string[];
  /** Width and height in CSS pixels. It shrinks to fit a narrower space. */
  size?: number;
  /** Replaces the spoken description. */
  label?: string;
}

/** Drawn hanging from the point (0, 0). */
export function Lantern() {
  return (
    <g>
      <circle cy="30" r="34" fill="var(--lamp)" opacity="0.16" />
      <circle cy="30" r="24" fill="var(--lamp)" opacity="0.24" />
      <path d="M-9 12 C-9 -4 9 -4 9 12" fill="none" stroke="var(--paper)" strokeWidth="4" />
      <path d="M-18 18 L-9 9 H9 L18 18 Z" fill="#d9603b" />
      <path d="M-14 18 H14 L11 45 H-11 Z" fill="var(--lamp)" />
      <path d="M0 23 C8 32 7 40 0 40 C-7 40 -8 32 0 23 Z" fill="#fff3c4" />
      <rect x="-15" y="44" width="30" height="8" rx="3" fill="#d9603b" />
    </g>
  );
}

/** A tortoise: never in a hurry. Flat layers, each with a shadow, like cut paper. */
export function Avatar({ wornRewardIds, size = 200, label }: AvatarProps) {
  const t = useNamespaceText('avatar');
  const lantern = wornRewardIds.includes(LANTERN_ID);
  const skin = '#8fcb8b';
  const shade = 'var(--ink)';

  return (
    <svg
      className="avatar"
      viewBox="0 0 240 240"
      width={size}
      height={size}
      role="img"
      aria-label={label ?? t(lantern ? 'picture.lantern' : 'picture.plain')}
      focusable="false"
    >
      <circle cx="120" cy="120" r="118" fill="var(--dusk)" />
      <g fill="var(--paper)">
        <circle cx="48" cy="62" r="3" />
        <circle cx="196" cy="70" r="2.5" />
        <circle cx="178" cy="36" r="3.5" />
        <circle cx="30" cy="112" r="2" />
      </g>
      {/* The street the character stands on. */}
      <path d="M15 178 Q120 152 225 178 A118 118 0 0 1 15 178 Z" fill="var(--dusk-deep)" />

      {/* Shell */}
      <ellipse cx="108" cy="155" rx="66" ry="64" fill={shade} opacity="0.3" />
      <ellipse cx="104" cy="150" rx="66" ry="64" fill="#c9693f" />
      <g fill="#e8935a">
        <path d="M46 128 L62 122 L70 138 L60 154 L42 148 Z" />
        <path d="M46 164 L63 166 L70 182 L60 192 L48 180 Z" />
        <path d="M162 128 L146 122 L138 138 L148 154 L166 148 Z" />
        <path d="M162 164 L145 166 L138 182 L148 192 L160 180 Z" />
      </g>

      {/* Feet */}
      <g fill={skin}>
        <ellipse cx="78" cy="209" rx="22" ry="14" />
        <ellipse cx="130" cy="209" rx="22" ry="14" />
      </g>

      {/* Tummy */}
      <ellipse cx="107" cy="163" rx="43" ry="48" fill={shade} opacity="0.22" />
      <ellipse cx="104" cy="159" rx="43" ry="48" fill="#fbe3a6" />
      <g fill="none" stroke="#d9ae5f" strokeWidth="3" strokeLinecap="round">
        <path d="M70 154 Q104 165 138 154" />
        <path d="M73 178 Q104 189 135 178" />
      </g>

      {/* Resting arm */}
      <path d="M68 137 Q40 150 48 174" fill="none" stroke={skin} strokeWidth="21" strokeLinecap="round" />

      {/* Head */}
      <ellipse cx="107" cy="87" rx="54" ry="49" fill={shade} opacity="0.22" />
      <ellipse cx="104" cy="82" rx="54" ry="49" fill={skin} />
      <g fill="#72b274">
        <circle cx="92" cy="42" r="5" />
        <circle cx="108" cy="39" r="6" />
        <circle cx="123" cy="44" r="4" />
      </g>
      <g fill="var(--card)">
        <circle cx="84" cy="78" r="14" />
        <circle cx="124" cy="78" r="14" />
      </g>
      <g fill={shade}>
        <circle cx="86" cy="80" r="8" />
        <circle cx="122" cy="80" r="8" />
      </g>
      <g fill="var(--card)">
        <circle cx="89" cy="77" r="3" />
        <circle cx="125" cy="77" r="3" />
      </g>
      <g fill="#f29a86" opacity="0.75">
        <ellipse cx="68" cy="100" rx="9" ry="6" />
        <ellipse cx="140" cy="100" rx="9" ry="6" />
      </g>
      <path d="M87 103 Q104 119 121 103" fill="none" stroke={shade} strokeWidth="5" strokeLinecap="round" />

      {/* Other arm: waves, or holds the lantern. */}
      {lantern ? (
        <>
          <path d="M142 142 Q164 160 188 138" fill="none" stroke={skin} strokeWidth="21" strokeLinecap="round" />
          <g transform="translate(190 140)">
            <g className="avatar-lantern">
              <Lantern />
            </g>
          </g>
          <circle cx="190" cy="138" r="11" fill={skin} />
        </>
      ) : (
        <path d="M142 142 Q170 144 176 116" fill="none" stroke={skin} strokeWidth="21" strokeLinecap="round" />
      )}
    </svg>
  );
}
