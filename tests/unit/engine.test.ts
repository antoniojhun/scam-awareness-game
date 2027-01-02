import { describe, expect, it } from 'vitest';
import { missionEngine } from '../../app/src/engine/mission';
import type { Mission } from '../../app/src/contracts/content';
import type { MissionSession } from '../../app/src/contracts/game';
import type { Profile } from '../../app/src/contracts/progress';

const scam = { id: 'scam', channel: 'text', truth: 'scam', costume: 'courier', trickster: 'fox', sender: 'Parcel Desk', sentAt: 'Today', body: 'Pay now.', spots: [{ kind: 'sender', label: 'Sender', note: 'Odd sender.' }, { kind: 'pressure', label: 'Timing', quote: 'Pay now.', note: 'Rushed.' }], clues: ['Unexpected payment.'], explanation: 'Unexpected payment.', difficulty: 'easy', checks: [{ id: 'official', label: 'Check independently', independent: true, result: 'No fee due.' }], pauseReaction: 'It waits.', reactions: { safe: 'Caught you.', scam: 'Good spot.', 'check-first': 'Good check.' } } as const;
const genuine = { id: 'genuine', channel: 'email', truth: 'genuine', costume: 'receptionist', sender: 'Clinic', address: 'desk@clinic.example', subject: 'Reminder', sentAt: 'Today', body: 'Appointment reminder.', spots: [{ kind: 'known-fact', label: 'Calendar', note: 'Matches your calendar.' }], clues: [], explanation: 'It matches your calendar.', difficulty: 'easy', reactions: { safe: 'Correct.', scam: 'Check first.', 'check-first': 'Good check.' } } as const;
const mission = { id: 'spot-the-scam', version: 1, topic: 'text', locale: 'en-AU', title: 'Practice', steps: [{ type: 'message', id: 'one', message: scam }, { type: 'message', id: 'two', message: genuine }, { type: 'story', id: 'story', situation: 'A message was opened.', choices: [{ id: 'help', label: 'Tell someone', effect: 'Get help.', helpful: true }, { id: 'hide', label: 'Hide it', effect: 'Wait.', helpful: false }] }, { type: 'summary', id: 'end', title: 'Done', takeaway: 'Stop and check.' }], rewardId: 'badge', sources: [], reviewer: null, reviewedOn: null, status: 'draft' } as unknown as Mission;
const freeze = <T>(value: T): T => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(freeze);
  }
  return value;
};
const initial = () => missionEngine.start(mission, null);
const act = (session: MissionSession, action: Parameters<typeof missionEngine.act>[2]) => missionEngine.act(freeze(mission), freeze(session), freeze(action));
const profile: Profile = { id: '3f0e7f0c-6a53-4d0c-9a53-0e6b0f3a2b11', nicknameId: 'quick-wombat', locale: 'en-AU', path: 'standard', avatar: { wornRewardIds: [] }, createdOn: '2026-12-24', missions: [], rewards: [], spotOns: 0, sound: true };
freeze(mission);
freeze(profile);
const recordProgress = (p: Profile, m: Mission, s: MissionSession, today: string) => missionEngine.recordProgress(freeze(p), freeze(m), freeze(s), today);

describe('mission engine actions', () => {
  it('starts fresh, resumes a matching saved step, and resets on a version change', () => {
    expect(initial()).toMatchObject({ stepId: 'one', phase: 'deciding' });
    expect(missionEngine.start(mission, freeze({ missionId: mission.id, missionVersion: 1, state: 'started', resumeStepId: 'story', resumeSpotOns: 0, round: 0, completedOn: null })).stepId).toBe('story');
    expect(missionEngine.start(mission, freeze({ missionId: mission.id, missionVersion: 2, state: 'started', resumeStepId: 'story', resumeSpotOns: 0, round: 0, completedOn: null })).stepId).toBe('one');
    expect(missionEngine.start(mission, freeze({ missionId: mission.id, missionVersion: 1, state: 'started', resumeStepId: 'missing', resumeSpotOns: 0, round: 0, completedOn: null })).stepId).toBe('one');
  });

  it('covers every action row and returns the same object when an action cannot apply', () => {
    let s = freeze(initial());
    expect(act(s, { type: 'inspect', spot: 'sender' })).toMatchObject({ inspected: ['sender'] });
    s = act(s, { type: 'inspect', spot: 'sender' });
    expect(act(s, { type: 'inspect', spot: 'link' })).toBe(s);
    const paused = act(s, { type: 'pause' });
    expect(paused).toMatchObject({ paused: true, inspected: ['sender', 'pressure'] });
    expect(act(paused, { type: 'pause' })).toBe(paused);
    expect(act(paused, { type: 'inspect', spot: 'sender' })).toMatchObject({ inspected: ['sender', 'pressure'] });
    expect(act(s, { type: 'decide', decision: 'safe' })).toMatchObject({ phase: 'reacting', outcome: { kind: 'fooled' } });
    expect(act(s, { type: 'decide', decision: 'check-first' })).toMatchObject({ choseToCheck: true, phase: 'checking' });
    expect(act(s, { type: 'decide', decision: 'scam' })).toMatchObject({ phase: 'reacting', outcome: { kind: 'spotted-scam' } });
    expect(act(s, { type: 'choose', choiceId: 'help' })).toBe(s);
    expect(act(s, { type: 'use-check', checkId: 'official' })).toBe(s);
    const checked = act(act(s, { type: 'decide', decision: 'check-first' }), { type: 'use-check', checkId: 'official' });
    expect(checked).toMatchObject({ usedCheckIds: ['official'] });
    expect(act(checked, { type: 'use-check', checkId: 'official' })).toBe(checked);
    const checking = act(s, { type: 'decide', decision: 'check-first' });
    expect(act(checking, { type: 'finish-checking' })).toMatchObject({ phase: 'deciding', choseToCheck: true });
    expect(act(checking, { type: 'decide', decision: 'scam' })).toBe(checking);
    expect(act(s, { type: 'finish-checking' })).toBe(s);
    expect(act(s, { type: 'retry' })).toBe(s);
    expect(act(s, { type: 'continue' })).toBe(s);
    const retried = act(act(s, { type: 'decide', decision: 'safe' }), { type: 'retry' });
    expect(retried).toMatchObject({ phase: 'deciding', inspected: ['sender'] });
    expect('outcome' in retried).toBe(false);
    const next = act(act(s, { type: 'decide', decision: 'scam' }), { type: 'continue' });
    expect(next).toMatchObject({ stepId: 'two', phase: 'deciding', inspected: [], usedCheckIds: [], choseToCheck: false, paused: false });
    expect(act(next, { type: 'decide', decision: 'scam' })).toMatchObject({ phase: 'reacting', outcome: { kind: 'turned-away-genuine' } });
    expect(act(next, { type: 'decide', decision: 'safe' })).toMatchObject({ phase: 'reacting', outcome: { kind: 'trusted-genuine' } });
    const story = act(act(next, { type: 'decide', decision: 'safe' }), { type: 'continue' });
    expect(act(story, { type: 'choose', choiceId: 'help' })).toMatchObject({ phase: 'reacting', outcome: { kind: 'story-choice', choiceId: 'help', helpful: true } });
    expect(act(story, { type: 'choose', choiceId: 'missing' })).toBe(story);
    const summary = act(act(story, { type: 'choose', choiceId: 'help' }), { type: 'continue' });
    expect(summary).toMatchObject({ stepId: 'end', phase: 'summary' });
    expect(act(summary, { type: 'continue' })).toMatchObject({ phase: 'finished' });
    expect(act(summary, { type: 'decide', decision: 'safe' })).toBe(summary);
    expect(act(act(s, { type: 'decide', decision: 'scam' }), { type: 'inspect', spot: 'sender' })).toMatchObject({ inspected: ['sender'] });
    expect(act(freeze(summary), { type: 'pause' })).toBe(summary);
    expect(freeze(s)).toEqual({ ...initial(), inspected: ['sender'] });
  });

  it('handles check-first without checks by staying in deciding', () => {
    const noChecks = freeze({ ...mission, steps: [mission.steps[1]!, mission.steps[0]!, mission.steps[3]!] } as Mission);
    const decided = missionEngine.act(noChecks, freeze(missionEngine.start(noChecks, null)), freeze({ type: 'decide', decision: 'check-first' as const }));
    expect(decided).toMatchObject({ phase: 'deciding', choseToCheck: true });
    expect(missionEngine.act(noChecks, freeze(decided), freeze({ type: 'decide', decision: 'check-first' as const }))).toBe(decided);
  });
});

describe('recordProgress', () => {
  it('returns the same profile when unchanged, resumes, completes and rewards once, and keeps first dates on replay', () => {
    const start = initial();
    const started = recordProgress(profile, mission, start, '2026-12-24');
    expect(started.missions[0]).toMatchObject({ state: 'started', resumeStepId: 'one' });
    expect(recordProgress(started, mission, start, '2026-12-24')).toBe(started);
    const completedSession = { ...start, stepId: 'end', phase: 'summary' } as MissionSession;
    const completed = recordProgress(started, mission, completedSession, '2026-12-25');
    expect(completed.missions[0]).toMatchObject({ state: 'completed', resumeStepId: null, completedOn: '2026-12-25' });
    expect(completed.rewards).toEqual([{ rewardId: 'badge', earnedOn: '2026-12-25' }]);
    const replay = recordProgress(completed, mission, completedSession, '2026-12-26');
    expect(replay.missions[0]?.completedOn).toBe('2026-12-25');
    expect(replay.rewards).toEqual(completed.rewards);
    const newer = { ...mission, version: 2 } as Mission;
    const versioned = recordProgress(completed, newer, missionEngine.start(newer, null), '2026-12-27');
    expect(versioned.missions[0]?.missionVersion).toBe(2);
    expect(versioned.missions[0]?.completedOn).toBe('2026-12-25');
  });
});

describe('spot-ons', () => {
  const run = (session: MissionSession, ...actions: Parameters<typeof missionEngine.act>[2][]) =>
    actions.reduce((current, action) => act(current, action), session);

  // Plays the two messages (with the given decisions) and the story to the summary, recording after
  // every step exactly as App does, so the running count is saved and banked for real.
  const playThrough = (from: Profile, decisions: ('safe' | 'scam')[], today: string) => {
    let session = missionEngine.start(mission, from.missions.find((m) => m.missionId === mission.id) ?? null);
    let current = recordProgress(from, mission, session, today);
    const step = (action: Parameters<typeof missionEngine.act>[2]) => {
      const nextSession = act(session, action);
      if (nextSession !== session) {
        session = nextSession;
        current = recordProgress(current, mission, session, today);
      }
    };
    for (const decision of decisions) {
      step({ type: 'decide', decision });
      step({ type: 'continue' });
    }
    step({ type: 'choose', choiceId: 'help' });
    step({ type: 'continue' });
    return { profile: current, session };
  };

  it('counts correct calls, banks them once at the summary, and a replay adds its own', () => {
    const once = playThrough(profile, ['scam', 'safe'], '2026-12-24'); // both calls correct
    expect(once.session).toMatchObject({ stepId: 'end', phase: 'summary', spotOns: 2 });
    expect(once.profile.spotOns).toBe(2);
    const twice = playThrough(once.profile, ['scam', 'safe'], '2026-12-25'); // replay, both correct
    expect(twice.profile.spotOns).toBe(4);
    const mixed = playThrough(twice.profile, ['safe', 'safe'], '2026-12-26'); // first call wrong
    expect(mixed.profile.spotOns).toBe(5);
    // Leaving the summary, or recording the same summary again, never banks a play-through twice.
    expect(recordProgress(once.profile, mission, act(once.session, { type: 'continue' }), '2026-12-27').spotOns).toBe(2);
    expect(recordProgress(once.profile, mission, once.session, '2026-12-27').spotOns).toBe(2);
  });

  it('ignores a mistake, and counts a retried call only once the right answer is kept', () => {
    expect(run(initial(), { type: 'decide', decision: 'safe' }, { type: 'continue' }).spotOns).toBe(0);
    const keptAfterRetry = run(
      initial(),
      { type: 'decide', decision: 'scam' },
      { type: 'retry' },
      { type: 'decide', decision: 'scam' },
      { type: 'continue' },
    );
    expect(keptAfterRetry.spotOns).toBe(1);
  });

  it('persists the kept correct answers, but not an un-continued one, if the player leaves part-way', () => {
    // Answer message one correctly and move on, then answer message two but leave before continuing.
    let session = missionEngine.start(mission, null);
    let current = recordProgress(profile, mission, session, '2026-12-24');
    session = act(session, { type: 'decide', decision: 'scam' }); // message one, correct
    current = recordProgress(current, mission, session, '2026-12-24');
    session = act(session, { type: 'continue' }); // kept → count 1, now at 'two'
    current = recordProgress(current, mission, session, '2026-12-24');
    session = act(session, { type: 'decide', decision: 'safe' }); // message two, correct but not yet continued
    current = recordProgress(current, mission, session, '2026-12-24');
    // Leaving now: the kept answer is saved; the un-continued one is not counted until 'continue'.
    expect(current.missions[0]).toMatchObject({ state: 'started', resumeStepId: 'two', resumeSpotOns: 1 });
    expect(missionEngine.start(mission, current.missions[0]!).spotOns).toBe(1);
  });

  it('keeps the running count across a break and restores it on resume, banking nothing until the summary', () => {
    const midPlay = { ...initial(), stepId: 'two', spotOns: 1 } as MissionSession;
    const stopped = recordProgress(profile, mission, midPlay, '2026-12-24');
    expect(stopped.missions[0]).toMatchObject({ state: 'started', resumeStepId: 'two', resumeSpotOns: 1 });
    expect(stopped.spotOns).toBe(0); // nothing banked while still playing
    // The bug was that resume restarted the count at 0; it must restore the saved count.
    expect(missionEngine.start(mission, stopped.missions[0]!)).toMatchObject({ stepId: 'two', spotOns: 1 });
    // A mission version change restarts the running count but leaves the lifetime total alone.
    const newer = { ...mission, version: 2 } as Mission;
    expect(missionEngine.start(newer, stopped.missions[0]!)).toMatchObject({ stepId: 'one', spotOns: 0 });
  });
});

describe('rounds', () => {
  const summary = { ...missionEngine.start(mission, null), stepId: 'end', phase: 'summary' } as MissionSession;

  it('starts at round 0, keeps it during play, and moves on once at the summary', () => {
    const started = recordProgress(profile, mission, initial(), '2026-12-24');
    expect(started.missions[0]?.round).toBe(0);
    const midPlay = recordProgress(started, mission, { ...initial(), stepId: 'two' }, '2026-12-24');
    expect(midPlay.missions[0]?.round).toBe(0);
    const done = recordProgress(midPlay, mission, summary, '2026-12-24');
    expect(done.missions[0]?.round).toBe(1);
    expect(recordProgress(done, mission, summary, '2026-12-25')).toBe(done);
    expect(recordProgress(done, mission, act(summary, { type: 'continue' }), '2026-12-25')).toBe(done);
  });

  it('keeps the next round through a replay and moves on again at its summary', () => {
    const first = recordProgress(recordProgress(profile, mission, initial(), '2026-12-24'), mission, summary, '2026-12-24');
    const replaying = recordProgress(first, mission, initial(), '2026-12-25');
    expect(replaying.missions[0]).toMatchObject({ state: 'completed', round: 1 });
    expect(recordProgress(replaying, mission, summary, '2026-12-25').missions[0]?.round).toBe(2);
    const newer = { ...mission, version: 2 } as Mission;
    expect(recordProgress(replaying, newer, missionEngine.start(newer, null), '2026-12-26').missions[0]?.round).toBe(1);
  });

  it('never restores more right answers than there are visitors before the resumed step', () => {
    // A save from before rounds can hold a count from a much longer play-through.
    const saved = { missionId: mission.id, missionVersion: 1, state: 'started', resumeStepId: 'two', resumeSpotOns: 9, round: 0, completedOn: null } as const;
    expect(missionEngine.start(mission, saved).spotOns).toBe(1);
  });
});

describe('after the summary', () => {
  const saved = (p: Profile) => p.missions[0]!;
  const summary = { ...missionEngine.start(mission, null), stepId: 'end', phase: 'summary' } as MissionSession;

  it('starts a replay from the first step, not the summary', () => {
    const completed = recordProgress(profile, mission, summary, '2026-12-24');
    const after = recordProgress(completed, mission, act(summary, { type: 'continue' }), '2026-12-25');
    expect(after).toBe(completed);
    expect(missionEngine.start(mission, saved(after)).stepId).toBe('one');
  });

  it('does not award the reward again when a replay reaches the summary', () => {
    const completed = recordProgress(profile, mission, summary, '2026-12-24');
    const replaying = recordProgress(completed, mission, { ...initial(), stepId: 'two' }, '2026-12-25');
    expect(saved(replaying)).toMatchObject({ state: 'completed', resumeStepId: 'two' });
    // Only the round moves on.
    expect(recordProgress(replaying, mission, summary, '2026-12-26')).toEqual({
      ...completed,
      missions: [{ ...saved(completed), round: 1 }],
    });
  });

  it('ignores a session from another mission or version', () => {
    expect(recordProgress(profile, mission, { ...initial(), missionId: 'other' }, '2026-12-24')).toBe(profile);
    expect(recordProgress(profile, mission, { ...initial(), missionVersion: 9 }, '2026-12-24')).toBe(profile);
  });
});
