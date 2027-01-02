import type {
  Decision,
  MessageStep,
  Mission,
  PracticeMessage,
  RewardItem,
  SpotKind,
  StoryStep,
  SummaryStep,
} from './content';
import type { MissionProgress, Profile, ProgressRecord } from './progress';

/** The result of a final choice, so screens never work out the rules again. */
export type Outcome =
  | { kind: 'spotted-scam' }
  | { kind: 'trusted-genuine' }
  | { kind: 'fooled' }
  | { kind: 'turned-away-genuine' }
  | { kind: 'story-choice'; choiceId: string; helpful: boolean };

interface SessionBase {
  readonly missionId: string;
  readonly missionVersion: number;
  readonly stepId: string;
  readonly inspected: readonly SpotKind[];
  readonly usedCheckIds: readonly string[];
  /** The player chose Check first at least once on this step. */
  readonly choseToCheck: boolean;
  readonly paused: boolean;
  /** Correct message calls accepted so far this play-through; joins the lifetime total at the summary. */
  readonly spotOns: number;
}

/**
 * One play-through, held in memory only and never saved.
 *
 * deciding: on a message or story, before a final choice.
 * checking: on a message with checks, after Check first.
 * reacting: on a message or story, after a final choice.
 * summary:  on the summary step. The mission counts as complete from here.
 * finished: the player left the summary.
 */
export type MissionSession =
  | (SessionBase & { readonly phase: 'deciding' | 'checking' | 'summary' | 'finished' })
  | (SessionBase & { readonly phase: 'reacting'; readonly outcome: Outcome });

export type MissionAction =
  | { type: 'inspect'; spot: SpotKind }
  | { type: 'pause' }
  | { type: 'decide'; decision: Decision }
  | { type: 'use-check'; checkId: string }
  | { type: 'finish-checking' }
  | { type: 'choose'; choiceId: string }
  | { type: 'retry' }
  | { type: 'continue' };

/**
 * Rules every engine must keep. An action outside its phase, or naming something the
 * step does not have, returns the same session object.
 *
 * | Action            | Works in            | Result                                     |
 * | ----------------- | ------------------- | ------------------------------------------ |
 * | inspect           | deciding, reacting  | adds the spot once                         |
 * | pause             | deciding, with a pressure spot | sets `paused` and adds `pressure` to `inspected`; the screen then shows `pauseReaction` and the pressure note |
 * | decide safe, scam | deciding, message   | reacting, with an outcome                  |
 * | decide check-first| deciding, message   | sets `choseToCheck`; checking if the message has checks, otherwise stays in deciding |
 * | use-check         | checking            | adds the check once and stays in checking, so its result can be read |
 * | finish-checking   | checking            | deciding                                   |
 * | choose            | deciding, story     | reacting, with an outcome                  |
 * | retry             | reacting            | deciding on the same step; keeps everything collected, drops the outcome |
 * | continue          | reacting, summary   | next step, or finished after the summary   |
 *
 * `continue` works whatever the outcome: a mistake never blocks the player. Moving to a
 * new step empties `inspected` and `usedCheckIds` and resets both flags.
 *
 * All functions are pure and never change their inputs.
 */
export interface MissionEngine {
  /**
   * Resumes at the saved step when the mission version matches and the step still
   * exists. Otherwise starts at the first step.
   */
  start(mission: Mission, saved: MissionProgress | null): MissionSession;
  act(mission: Mission, session: MissionSession, action: MissionAction): MissionSession;
  /**
   * Updates the profile to match the session. Call it after `start` and every `act`.
   *
   * - Before the summary: saves the current step as `resumeStepId`. A completed mission
   *   stays completed.
   * - At the summary: marks the mission complete, clears `resumeStepId`, and adds
   *   `mission.rewardId` if it was not already earned.
   * - Keeps `round` during play, and adds 1 once when a play-through reaches the summary.
   * - A replay keeps the first `completedOn` and `earnedOn`.
   * - Returns the same profile object when nothing changed.
   *
   * `today` is the player's local date as YYYY-MM-DD.
   */
  recordProgress(profile: Profile, mission: Mission, session: MissionSession, today: string): Profile;
}

export type StorageNotice =
  /** Saved data was unreadable. A copy was kept and a fresh record started. */
  | 'recovered-from-damage'
  /** Storage is full or blocked. Play continues but will not be kept. */
  | 'not-saving';

export interface StoreResult {
  readonly record: ProgressRecord;
  /** Empty when all is well. Both can apply at once. */
  readonly notices: readonly StorageNotice[];
}

/** Every method except `load` and `exportText` also saves. None of them throw. */
export interface ProgressStore {
  load(): StoreResult;
  save(record: ProgressRecord): StoreResult;
  /** Makes the new profile active. */
  addProfile(record: ProgressRecord, profile: Profile): StoreResult;
  /**
   * Removing the active profile leaves none active. Also deletes any copy kept after
   * damage, because it may hold the removed player's data.
   */
  removeProfile(record: ProgressRecord, profileId: string): StoreResult;
  /** Readable text the player can keep. */
  exportText(record: ProgressRecord): string;
  /** Deletes everything, including any copy kept after damage. Returns an empty record. */
  removeAll(): StoreResult;
}

export interface StepProps<S extends MessageStep | StoryStep | SummaryStep> {
  readonly step: S;
  readonly session: MissionSession;
  readonly onAction: (action: MissionAction) => void;
}

export type MessageStepProps = StepProps<MessageStep>;
export type StoryStepProps = StepProps<StoryStep>;
export interface SummaryStepProps extends StepProps<SummaryStep> {
  /** Every message in the mission, for the line-up of unmasked tricksters. */
  readonly messages: readonly PracticeMessage[];
  readonly reward: RewardItem | null;
}
