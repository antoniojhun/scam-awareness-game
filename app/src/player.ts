import type { Locale } from './contracts/content';
import { nicknameIdSchema, type Profile } from './contracts/progress';

/** The player's own date, not UTC, as YYYY-MM-DD. */
export function localDate(now = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** `crypto.randomUUID` is missing on plain http, such as a phone testing over home wifi. */
function uuid(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

export function newProfile(today: string, locale: Locale): Profile {
  const names = nicknameIdSchema.options;
  return {
    id: uuid(),
    nicknameId: names[Math.floor(Math.random() * names.length)]!,
    locale,
    path: 'standard',
    avatar: { wornRewardIds: [] },
    createdOn: today,
    missions: [],
    rewards: [],
    spotOns: 0,
    sound: true,
  };
}
