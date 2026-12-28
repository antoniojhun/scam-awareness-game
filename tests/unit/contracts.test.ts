import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  helpContactSchema,
  isReviewCurrent,
  missionSchema,
  practiceMessageSchema,
  publishedMissionSchema,
} from '../../app/src/contracts/content';
import { progressRecordSchema } from '../../app/src/contracts/progress';
import helpAU from '../../content/help/AU.json';
import helpKo from '../../content/help/AU.ko.json';
import helpZhHans from '../../content/help/AU.zh-Hans.json';

const scam = {
  id: 'parcel-fee',
  channel: 'text',
  truth: 'scam',
  costume: 'courier',
  trickster: 'fox',
  sender: 'Parcel Desk',
  sentAt: 'Today 4:59 pm',
  body: 'Pay a small fee: parcel-fee.example',
  linkText: 'parcel-fee.example',
  spots: [{ kind: 'link', label: 'Link', note: 'Not the parcel company.' }],
  clues: ['The link goes somewhere else.'],
  explanation: 'The link does not match.',
  difficulty: 'easy',
  reactions: { safe: 'Gotcha!', scam: 'Nice dodge.', 'check-first': 'Good idea.' },
};
const genuine = {
  ...scam,
  id: 'dentist',
  truth: 'genuine',
  costume: 'receptionist',
  trickster: undefined,
  linkText: undefined,
  clues: [],
  spots: [{ kind: 'known-fact', label: 'Calendar', note: 'Same time as your calendar.' }],
};
const mission = {
  id: 'spot-the-scam',
  version: 1,
  topic: 'text',
  locale: 'en-AU',
  title: 'Spot the scam message',
  steps: [
    { type: 'message', id: 'one', message: scam },
    { type: 'message', id: 'two', message: genuine },
    { type: 'summary', id: 'end', title: 'Done', takeaway: 'Stop. Look. Check.' },
  ],
  sources: [],
  reviewer: null,
  reviewedOn: null,
  status: 'draft',
};
const profile = {
  id: '3f0e7f0c-6a53-4d0c-9a53-0e6b0f3a2b11',
  nicknameId: 'quick-wombat',
  locale: 'en-AU',
  path: 'standard',
  avatar: { wornRewardIds: ['hat'] },
  createdOn: '2026-12-24',
  missions: [],
  rewards: [{ rewardId: 'hat', earnedOn: '2026-12-24' }],
};
const record = { schemaVersion: 1, activeProfileId: profile.id, profiles: [profile] };
const ok = (schema: { safeParse(v: unknown): { success: boolean } }, value: unknown) =>
  schema.safeParse(value).success;

describe('content contract', () => {
  it('accepts a draft mission with a scam and a genuine message', () => {
    expect(missionSchema.parse(mission).id).toBe('spot-the-scam');
  });
  it('rejects a scam without a clue', () => {
    expect(ok(practiceMessageSchema, { ...scam, clues: [] })).toBe(false);
  });
  it('rejects a genuine message without separate evidence', () => {
    const spots = [{ kind: 'sender', label: 'Sender', note: 'Looks fine.' }];
    expect(ok(practiceMessageSchema, { ...genuine, spots })).toBe(false);
  });
  it('rejects checks that are all controlled by the sender', () => {
    const checks = [{ id: 'their-number', label: 'Call it', independent: false, result: 'Hello!' }];
    expect(ok(practiceMessageSchema, { ...scam, checks })).toBe(false);
  });
  it('rejects a mission with only scams', () => {
    expect(ok(missionSchema, { ...mission, steps: [mission.steps[0], mission.steps[2]] })).toBe(false);
  });
  it('rejects approval without a source, reviewer and date', () => {
    expect(ok(missionSchema, { ...mission, status: 'approved' })).toBe(false);
  });
  it('publishes approved missions only', () => {
    const reviewed = {
      ...mission,
      status: 'reviewed',
      reviewer: 'A Reviewer',
      reviewedOn: '2026-12-24',
      sources: [{ title: 'Guide', url: 'https://example.org/guide', readOn: '2026-12-24' }],
    };
    expect(ok(missionSchema, reviewed)).toBe(true);
    expect(ok(publishedMissionSchema, reviewed)).toBe(false);
    expect(ok(publishedMissionSchema, { ...reviewed, status: 'approved' })).toBe(true);
  });
  it('treats a review as current for one year', () => {
    expect(isReviewCurrent('2026-12-24', '2027-12-24')).toBe(true);
    expect(isReviewCurrent('2026-12-24', '2027-12-25')).toBe(false);
    expect(isReviewCurrent('2026-12-24', '2026-12-23')).toBe(false);
  });
  it('requires a pause reaction with pressure, quoted once from the body', () => {
    const rush = {
      ...scam,
      body: 'Pay a small fee: parcel-fee.example Only 60 seconds left!',
      spots: [
        ...scam.spots,
        { kind: 'pressure', label: 'The timing', quote: 'Only 60 seconds left!', note: 'A rush.' },
      ],
    };
    expect(ok(practiceMessageSchema, rush)).toBe(false);
    expect(ok(practiceMessageSchema, { ...rush, pauseReaction: 'It fidgets.' })).toBe(true);
    const twice = { ...rush, pauseReaction: 'It fidgets.', body: `${rush.body} ${rush.body}` };
    expect(ok(practiceMessageSchema, twice)).toBe(false);
  });
  it('keeps the link inside the message, once, clear of other quoted words', () => {
    const request = { kind: 'request', label: 'Asks for', quote: 'fee: parcel-fee', note: 'Money.' };
    expect(ok(practiceMessageSchema, { ...scam, body: 'Pay a small fee.' })).toBe(false);
    expect(ok(practiceMessageSchema, { ...scam, spots: [...scam.spots, request] })).toBe(false);
  });
  it('keeps quoted words inside one bubble', () => {
    const request = (quote: string) => ({
      ...scam,
      body: 'Hi Mum\n\nCan you pay? parcel-fee.example',
      spots: [...scam.spots, { kind: 'request', label: 'Asks for', quote, note: 'Money.' }],
    });
    expect(ok(practiceMessageSchema, request('Can you pay?'))).toBe(true);
    expect(ok(practiceMessageSchema, request('Mum\n\nCan you pay?'))).toBe(false);
  });
  it('gives every email, and only emails, an address and a subject', () => {
    const email = { ...scam, channel: 'email', address: 'desk@parcel.example', subject: 'Your parcel' };
    expect(ok(practiceMessageSchema, email)).toBe(true);
    expect(ok(practiceMessageSchema, { ...email, subject: undefined })).toBe(false);
    expect(ok(practiceMessageSchema, { ...email, channel: 'text' })).toBe(false);
  });
  it('names a trickster on scams only', () => {
    expect(ok(practiceMessageSchema, { ...scam, trickster: undefined })).toBe(false);
    expect(ok(practiceMessageSchema, { ...genuine, trickster: 'fox' })).toBe(false);
  });
});

describe('progress contract', () => {
  const withProfile = (change: object) => ({ ...record, profiles: [{ ...profile, ...change }] });

  it('accepts a normal record', () => {
    expect(progressRecordSchema.parse(record).profiles).toHaveLength(1);
  });
  it('rejects any field that is not in the contract', () => {
    expect(ok(progressRecordSchema, withProfile({ email: 'a@b.example' }))).toBe(false);
  });
  it('rejects typed names and free text in ids', () => {
    const entry = { missionId: 'm', missionVersion: 1, state: 'started', completedOn: null };
    expect(ok(progressRecordSchema, withProfile({ nicknameId: 'Jane Doe' }))).toBe(false);
    expect(ok(progressRecordSchema, withProfile({ missions: [{ ...entry, resumeStepId: 'one' }] }))).toBe(true);
    expect(ok(progressRecordSchema, withProfile({ missions: [{ ...entry, resumeStepId: 'said safe' }] }))).toBe(false);
  });
  it('rejects a duplicate reward', () => {
    const rewards = [profile.rewards[0], profile.rewards[0]];
    expect(ok(progressRecordSchema, withProfile({ rewards }))).toBe(false);
  });
  it('rejects wearing an item that was not earned', () => {
    expect(ok(progressRecordSchema, withProfile({ rewards: [] }))).toBe(false);
  });
  it('keeps a completion during a replay, and requires its date', () => {
    const entry = { missionId: 'm', missionVersion: 1, state: 'completed', resumeStepId: 'one' };
    expect(ok(progressRecordSchema, withProfile({ missions: [{ ...entry, completedOn: '2026-12-24' }] }))).toBe(true);
    expect(ok(progressRecordSchema, withProfile({ missions: [{ ...entry, completedOn: null }] }))).toBe(false);
  });
});

describe('help contacts across languages', () => {
  const locales = {
    'en-AU': z.array(helpContactSchema).parse(helpAU),
    ko: z.array(helpContactSchema).parse(helpKo),
    'zh-Hans': z.array(helpContactSchema).parse(helpZhHans),
  };
  const entries = Object.entries(locales);

  it('every language file is a non-empty list of valid contacts', () => {
    for (const [, contacts] of entries) expect(contacts.length).toBeGreaterThan(0);
  });

  // The facts (number, link, check date) must be identical in every language a
  // contact appears in; only the name and plain-language purpose are translated.
  // A locale may carry extra contacts (e.g. an interpreter line), so compare the
  // ids shared by all languages.
  it('shared contacts carry the same facts in every language', () => {
    const shared = entries
      .map(([, contacts]) => new Set(contacts.map((contact) => contact.id)))
      .reduce((all, ids) => new Set([...all].filter((id) => ids.has(id))));
    expect(shared.size).toBeGreaterThan(0);

    for (const id of shared) {
      const facts = entries.map(([locale, contacts]) => {
        const contact = contacts.find((item) => item.id === id)!;
        return {
          locale,
          country: contact.country,
          phone: contact.phone,
          url: contact.url,
          checkedOn: contact.checkedOn,
        };
      });
      const first = facts[0]!;
      for (const other of facts.slice(1)) {
        expect(
          { country: other.country, phone: other.phone, url: other.url, checkedOn: other.checkedOn },
          `${id} facts in ${other.locale} should match en-AU`,
        ).toEqual({
          country: first.country,
          phone: first.phone,
          url: first.url,
          checkedOn: first.checkedOn,
        });
      }
    }
  });
});
