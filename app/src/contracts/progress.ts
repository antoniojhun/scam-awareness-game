import { z } from 'zod';
import { idSchema, localeSchema } from './content';

export const CURRENT_SCHEMA_VERSION = 1;

/**
 * Saved as ids and shown in the player's language. A fixed list means a real name
 * can never be saved.
 */
export const nicknameIdSchema = z.enum([
  'quick-wombat',
  'calm-koala',
  'clever-quokka',
  'brave-bilby',
  'sunny-gecko',
  'wise-platypus',
  'gentle-emu',
  'curious-numbat',
]);

/**
 * No entry means the mission is new. `missionVersion` is the version last played.
 * `resumeStepId` is where to continue, or null when not part-way through. A completed
 * mission can have one during a replay, which never removes the completion.
 */
export const missionProgressSchema = z
  .strictObject({
    missionId: idSchema,
    missionVersion: z.int().positive(),
    state: z.enum(['new', 'started', 'completed']),
    resumeStepId: idSchema.nullable(),
    /** The running correct-call count of a play-through in progress, so a break does not lose it. A total, never individual answers; 0 and cleared once banked at the summary. */
    resumeSpotOns: z.int().nonnegative().default(0),
    /** Which round of visitors is being played, or comes next. A number, never what was seen. */
    round: z.int().nonnegative().default(0),
    completedOn: z.iso.date().nullable(),
  })
  .superRefine((progress, ctx) => {
    if ((progress.state === 'completed') !== (progress.completedOn !== null)) {
      ctx.addIssue({ code: 'custom', message: 'Only completed missions have a completion date.' });
    }
    if (progress.state === 'started' && progress.resumeStepId === null) {
      ctx.addIssue({ code: 'custom', message: 'A started mission needs a step to resume.' });
    }
    if (progress.state === 'new' && progress.resumeStepId !== null) {
      ctx.addIssue({ code: 'custom', message: 'A new mission has no step to resume.' });
    }
  });

export const earnedRewardSchema = z.strictObject({ rewardId: idSchema, earnedOn: z.iso.date() });

const isUnique = (values: string[]) => new Set(values).size === values.length;

export const profileSchema = z
  .strictObject({
    id: z.uuid(),
    nicknameId: nicknameIdSchema,
    locale: localeSchema,
    path: z.enum(['child', 'teen', 'standard', 'extra-guidance']),
    avatar: z.strictObject({ wornRewardIds: z.array(idSchema) }),
    createdOn: z.iso.date(),
    missions: z.array(missionProgressSchema),
    rewards: z.array(earnedRewardSchema),
    /** A device-only tally of correct message calls. Defaults so saves from before it loads unchanged. */
    spotOns: z.int().nonnegative().default(0),
    /** Whether the game makes its short sounds. Defaults on, so older saves load unchanged. */
    sound: z.boolean().default(true),
  })
  .superRefine((profile, ctx) => {
    const earned = profile.rewards.map((reward) => reward.rewardId);
    if (!isUnique(earned)) {
      ctx.addIssue({ code: 'custom', path: ['rewards'], message: 'A reward is earned once.' });
    }
    if (!isUnique(profile.missions.map((mission) => mission.missionId))) {
      ctx.addIssue({ code: 'custom', path: ['missions'], message: 'Keep one entry per mission.' });
    }
    if (!isUnique(profile.avatar.wornRewardIds)) {
      ctx.addIssue({ code: 'custom', path: ['avatar'], message: 'Wear each item once.' });
    }
    if (!profile.avatar.wornRewardIds.every((rewardId) => earned.includes(rewardId))) {
      ctx.addIssue({ code: 'custom', path: ['avatar'], message: 'Only earned items can be worn.' });
    }
  });

/** Everything the game saves. Strict objects reject any field not listed here. */
export const progressRecordSchema = z
  .strictObject({
    schemaVersion: z.literal(CURRENT_SCHEMA_VERSION),
    activeProfileId: z.uuid().nullable(),
    profiles: z.array(profileSchema),
  })
  .superRefine((record, ctx) => {
    const ids = record.profiles.map((profile) => profile.id);
    if (!isUnique(ids)) {
      ctx.addIssue({ code: 'custom', path: ['profiles'], message: 'Profile ids must be unique.' });
    }
    if (record.activeProfileId !== null && !ids.includes(record.activeProfileId)) {
      ctx.addIssue({ code: 'custom', path: ['activeProfileId'], message: 'Unknown profile.' });
    }
  });

export type MissionProgress = z.infer<typeof missionProgressSchema>;
export type EarnedReward = z.infer<typeof earnedRewardSchema>;
export type NicknameId = z.infer<typeof nicknameIdSchema>;
export type Profile = z.infer<typeof profileSchema>;
export type ProgressRecord = z.infer<typeof progressRecordSchema>;
