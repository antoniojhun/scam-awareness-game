import { z } from 'zod';
import {
  helpContactSchema,
  missionSchema,
  rewardItemSchema,
  type HelpContact,
  type Locale,
  type Mission,
} from './contracts/content';
import rewardList from '../../content/rewards.json';

const files = import.meta.glob<unknown>('../../content/missions/*/*.json', {
  eager: true,
  import: 'default',
});
const missions = Object.values(files).map((file) => missionSchema.parse(file));

/** Playing order. */
export const missionOrder = ['spot-the-scam', 'i-clicked-it'] as const;
export type MissionId = (typeof missionOrder)[number];

export function getMission(id: MissionId, locale: Locale): Mission {
  const mission =
    missions.find((item) => item.id === id && item.locale === locale) ??
    missions.find((item) => item.id === id && item.locale === 'en-AU');
  if (!mission) throw new Error(`Missing mission: ${id}`);
  return mission;
}

export const rewards = z.array(rewardItemSchema).parse(rewardList);

/** Languages the game can be played in, each named in its own words. */
export const languages = [
  { locale: 'en-AU', name: 'English' },
  { locale: 'ko', name: '한국어' },
  { locale: 'zh-Hans', name: '简体中文' },
] as const satisfies readonly { locale: Locale; name: string }[];

/** The first language on the device's list that the game has. */
export function deviceLocale(preferred: readonly string[]): Locale {
  for (const tag of preferred) {
    if (/^en\b/i.test(tag)) return 'en-AU';
    if (/^ko\b/i.test(tag)) return 'ko';
    if (/^zh\b/i.test(tag) && !/hant|-(tw|hk|mo)\b/i.test(tag)) return 'zh-Hans';
  }
  return 'en-AU';
}

const helpFiles = import.meta.glob<unknown>('../../content/help/*.json', {
  eager: true,
  import: 'default',
});

/** Australian services, described in the player's language. */
export function getHelpContacts(locale: Locale): HelpContact[] {
  const file = helpFiles[`../../content/help/AU.${locale}.json`] ?? helpFiles['../../content/help/AU.json'];
  return z.array(helpContactSchema).parse(file);
}
