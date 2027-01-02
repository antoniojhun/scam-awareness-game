import { z } from 'zod';

export const idSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const text = z.string().trim().min(1);
const id = idSchema;
const httpsUrl = z.url({ protocol: /^https$/ });

export const localeSchema = z.enum(['en-AU', 'ko', 'ja', 'zh-Hans']);

export const topicSchema = z.enum([
  'email',
  'text',
  'call',
  'qr',
  'social',
  'passwords',
  'updates',
  'leaked-details',
  'ai-use',
  'after-a-mistake',
]);

/** `safe` is shown as "Trust it" and `scam` as "Dodge it". */
export const decisionSchema = z.enum(['safe', 'scam', 'check-first']);

/**
 * A part of the message the player can look at more closely.
 *
 * Where it appears: `sender` on the sender, `link` on `linkText` in the body (or on the QR code
 * itself when the channel is qr), `known-fact` on an object beside the message, `request` and
 * `pressure` on their `quote` in the body.
 */
export const spotSchema = z.strictObject({
  kind: z.enum(['sender', 'link', 'request', 'pressure', 'known-fact']),
  /** Neutral button name, such as "Who sent it". It must never hint at the answer. */
  label: text,
  /** Exact words from `body`. Only for `request` and `pressure`, which need it. */
  quote: text.optional(),
  /** Shown after the player looks. */
  note: text,
});

/** Safe to show before the answer. It must not hint at whether the message is a scam. */
export const costumeSchema = z.enum([
  'courier',
  'receptionist',
  'prize-host',
  'relative',
  'librarian',
  'banker',
  'support-agent',
  'parking-officer',
  'tradie',
  'recruiter',
]);

/** Who is under the costume. Show it only after the player's final choice. */
export const tricksterSchema = z.enum(['fox', 'magpie', 'raccoon', 'quokka']);

/** For qr only: where the player came across the code, so the scene can picture it. */
export const qrSceneSchema = z.enum(['letterbox', 'parking-meter', 'parking-sign']);

export const checkRouteSchema = z.strictObject({
  id,
  label: text,
  /** False when the route came from the message itself, so the sender controls it. */
  independent: z.boolean(),
  result: text,
});

export const practiceMessageSchema = z
  .strictObject({
    id,
    channel: z.enum(['email', 'text', 'call', 'qr', 'social']),
    truth: z.enum(['scam', 'genuine']),
    costume: costumeSchema,
    /** Scams only. */
    trickster: tricksterSchema.optional(),
    /** The name or number a phone would show. */
    sender: text,
    /** The address behind the sender's name. Emails only, and every email needs one. */
    address: text.optional(),
    /** Emails only, and every email needs one. */
    subject: text.optional(),
    /** When it arrived, as a phone would show it, such as "Today 4:59 pm". For qr, where the code was found. */
    sentAt: text,
    /** For qr only: where the code sits, so the scene can picture it. */
    scene: qrSceneSchema.optional(),
    /** A blank line starts a new text bubble, or a new paragraph in an email. */
    body: text,
    /** The part of `body` drawn as a link. It never becomes a working one. Not for qr: a QR code hides its address. */
    linkText: text.optional(),
    spots: z.array(spotSchema).min(1),
    /** Short list for "look again" after a mistake on a scam. May be empty if genuine. */
    clues: z.array(text),
    /**
     * One sentence shown after every final choice. For a scam it names the main clue;
     * for a genuine message it says what confirmed it and how to check.
     */
    explanation: text,
    difficulty: z.enum(['easy', 'medium', 'hard']),
    checks: z.array(checkRouteSchema).optional(),
    /** What the visitor does when the player pauses. Goes with a `pressure` spot. */
    pauseReaction: text.optional(),
    /** The visitor's response only. It must not repeat the clue or explanation. */
    reactions: z.strictObject({ safe: text, scam: text, 'check-first': text }),
  })
  .superRefine((message, ctx) => {
    const fail = (path: string, reason: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message: reason });
    const kinds = message.spots.map((spot) => spot.kind);

    if (new Set(kinds).size !== kinds.length) fail('spots', 'Use each kind of spot once.');
    if (message.truth === 'scam' && message.clues.length === 0) {
      fail('clues', 'A scam needs at least one clue.');
    }
    if (message.checks) {
      const ids = message.checks.map((check) => check.id);
      if (new Set(ids).size !== ids.length) fail('checks', 'Check ids must be unique.');
      if (!message.checks.some((check) => check.independent)) {
        fail('checks', 'Offer at least one independent way to check.');
      }
    }
    const canBeConfirmed =
      kinds.includes('known-fact') || message.checks?.some((check) => check.independent);
    if (message.truth === 'genuine' && !canBeConfirmed) {
      fail('spots', 'A genuine message needs separate evidence: a known fact or independent check.');
    }
    if ((message.pauseReaction !== undefined) !== kinds.includes('pressure')) {
      fail('pauseReaction', 'A pressure spot and a pause reaction go together.');
    }
    if (message.channel === 'qr') {
      // A QR code hides its address, so there is nothing to draw in the body; the link spot
      // sits on the code itself and its note says where the code leads.
      if (message.linkText !== undefined) {
        fail('linkText', 'A QR message hides its address; put it in the link spot note, not linkText.');
      }
      if (!kinds.includes('link')) {
        fail('spots', 'A QR message needs a link spot so players can check where the code leads.');
      }
    } else if ((message.linkText !== undefined) !== kinds.includes('link')) {
      fail('spots', 'A shown link and a link spot go together.');
    }
    if ((message.trickster !== undefined) !== (message.truth === 'scam')) {
      fail('trickster', 'Every scam has a trickster, and genuine messages have none.');
    }
    const isEmail = message.channel === 'email';
    if (isEmail !== (message.address !== undefined) || isEmail !== (message.subject !== undefined)) {
      fail('address', 'An email has an address and a subject, and nothing else does.');
    }
    if ((message.scene !== undefined) !== (message.channel === 'qr')) {
      fail('scene', 'A qr message shows where its code sits, and nothing else does.');
    }
    const quoted: [number, number][] = [];
    const place = (words: string) => {
      const start = message.body.indexOf(words);
      if (start === -1 || message.body.indexOf(words, start + 1) !== -1) {
        fail('spots', 'Quoted words and the link must appear exactly once in the body.');
      } else if (words.includes('\n\n')) {
        fail('spots', 'Quoted words must stay inside one bubble.');
      } else {
        quoted.push([start, start + words.length]);
      }
    };
    if (message.linkText !== undefined) place(message.linkText);
    for (const spot of message.spots) {
      const needsQuote = spot.kind === 'request' || spot.kind === 'pressure';
      if (needsQuote !== (spot.quote !== undefined)) {
        fail('spots', 'Only request and pressure spots have a quote, and both need one.');
      } else if (spot.quote !== undefined) {
        place(spot.quote);
      }
    }
    quoted.sort((a, b) => a[0] - b[0]);
    if (quoted.some(([start], index) => index > 0 && start < quoted[index - 1]![1])) {
      fail('spots', 'Quoted words and the link must not overlap.');
    }
  });

export const messageStepSchema = z.strictObject({
  type: z.literal('message'),
  id,
  message: practiceMessageSchema,
});

export const storyStepSchema = z
  .strictObject({
    type: z.literal('story'),
    id,
    situation: text,
    choices: z
      .array(z.strictObject({ id, label: text, effect: text, helpful: z.boolean() }))
      .min(2),
  })
  .superRefine((step, ctx) => {
    const ids = step.choices.map((choice) => choice.id);
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: 'custom', path: ['choices'], message: 'Choice ids must be unique.' });
    }
    if (!step.choices.some((choice) => choice.helpful)) {
      ctx.addIssue({ code: 'custom', path: ['choices'], message: 'Offer a helpful choice.' });
    }
  });

export const summaryStepSchema = z.strictObject({
  type: z.literal('summary'),
  id,
  title: text,
  takeaway: text,
});

export const stepSchema = z.discriminatedUnion('type', [
  messageStepSchema,
  storyStepSchema,
  summaryStepSchema,
]);

export const sourceSchema = z.strictObject({ title: text, url: httpsUrl, readOn: z.iso.date() });

export const missionSchema = z
  .strictObject({
    id,
    version: z.int().positive(),
    topic: topicSchema,
    locale: localeSchema,
    title: text,
    steps: z.array(stepSchema).min(1),
    /** The one place that links a mission to its reward. */
    rewardId: id.optional(),
    sources: z.array(sourceSchema),
    reviewer: text.nullable(),
    reviewedOn: z.iso.date().nullable(),
    status: z.enum(['draft', 'reviewed', 'approved', 'retired']),
  })
  .superRefine((mission, ctx) => {
    const fail = (path: string, reason: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message: reason });
    const stepIds = mission.steps.map((step) => step.id);
    const messages = mission.steps.flatMap((step) => (step.type === 'message' ? [step.message] : []));

    if (new Set(stepIds).size !== stepIds.length) fail('steps', 'Step ids must be unique.');
    if (new Set(messages.map((message) => message.id)).size !== messages.length) {
      fail('steps', 'Message ids must be unique.');
    }
    const summaries = mission.steps.filter((step) => step.type === 'summary');
    if (summaries.length !== 1 || mission.steps.at(-1)?.type !== 'summary') {
      fail('steps', 'End with exactly one summary.');
    }
    if (messages.length > 0) {
      const truths = new Set(messages.map((message) => message.truth));
      if (truths.size < 2) fail('steps', 'Include both a scam and a genuine message.');
    } else if (!mission.steps.some((step) => step.type === 'story')) {
      fail('steps', 'Include a message or a story.');
    }
    if (mission.status === 'reviewed' || mission.status === 'approved') {
      if (mission.sources.length === 0) fail('sources', 'Reviewed content needs a source.');
      if (!mission.reviewer) fail('reviewer', 'Reviewed content needs a reviewer.');
      if (!mission.reviewedOn) fail('reviewedOn', 'Reviewed content needs a review date.');
    }
  });

export const helpContactSchema = z
  .strictObject({
    id,
    country: z.string().regex(/^[A-Z]{2}$/),
    name: text,
    purpose: text,
    phone: text.optional(),
    url: httpsUrl.optional(),
    checkedOn: z.iso.date(),
  })
  .refine((contact) => contact.phone || contact.url, 'Give a phone number or a web address.');

export const rewardItemSchema = z.strictObject({
  id,
  kind: z.enum(['achievement', 'avatar']),
  name: text,
});

/** The only schema the shipped game may load missions with. Drafts are for development. */
export const publishedMissionSchema = missionSchema.refine(
  (mission) => mission.status === 'approved',
  'Only approved missions can be published.',
);

/** The release check fails when this is false. Dates are YYYY-MM-DD. */
export function isReviewCurrent(reviewedOn: string, today: string): boolean {
  const expires = new Date(`${reviewedOn}T00:00:00Z`);
  expires.setUTCFullYear(expires.getUTCFullYear() + 1);
  return reviewedOn <= today && today <= expires.toISOString().slice(0, 10);
}

export type Locale = z.infer<typeof localeSchema>;
export type Decision = z.infer<typeof decisionSchema>;
export type Spot = z.infer<typeof spotSchema>;
export type SpotKind = Spot['kind'];
export type CheckRoute = z.infer<typeof checkRouteSchema>;
export type PracticeMessage = z.infer<typeof practiceMessageSchema>;
export type MessageStep = z.infer<typeof messageStepSchema>;
export type StoryStep = z.infer<typeof storyStepSchema>;
export type SummaryStep = z.infer<typeof summaryStepSchema>;
export type Step = z.infer<typeof stepSchema>;
export type Costume = z.infer<typeof costumeSchema>;
export type Trickster = z.infer<typeof tricksterSchema>;
export type QrScene = z.infer<typeof qrSceneSchema>;
export type Mission = z.infer<typeof missionSchema>;
export type HelpContact = z.infer<typeof helpContactSchema>;
export type RewardItem = z.infer<typeof rewardItemSchema>;
