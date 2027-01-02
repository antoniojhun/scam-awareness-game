import type { Mission } from '../contracts/content';
import type { MissionEngine, MissionSession, Outcome } from '../contracts/game';
import type { MissionProgress } from '../contracts/progress';

function makeSession(mission: Mission, stepId: string, spotOns = 0): MissionSession {
  const step = mission.steps.find((candidate) => candidate.id === stepId);
  return {
    missionId: mission.id,
    missionVersion: mission.version,
    stepId,
    inspected: [],
    usedCheckIds: [],
    choseToCheck: false,
    paused: false,
    spotOns,
    phase: step?.type === 'summary' ? 'summary' : 'deciding',
  };
}

function outcomeFor(messageTruth: 'scam' | 'genuine', decision: 'safe' | 'scam'): Outcome {
  if (messageTruth === 'scam') return decision === 'scam' ? { kind: 'spotted-scam' } : { kind: 'fooled' };
  return decision === 'safe' ? { kind: 'trusted-genuine' } : { kind: 'turned-away-genuine' };
}

export const missionEngine: MissionEngine = {
  start(mission, saved) {
    const resume = saved && saved.missionId === mission.id && saved.missionVersion === mission.version
      ? saved.resumeStepId
      : null;
    const step = resume ? mission.steps.find((candidate) => candidate.id === resume) : undefined;
    if (!step || !saved) return makeSession(mission, mission.steps[0]!.id);
    // A save from before rounds can hold more right answers than this round has behind it.
    const behind = mission.steps.slice(0, mission.steps.indexOf(step)).filter((item) => item.type === 'message');
    return makeSession(mission, step.id, Math.min(saved.resumeSpotOns, behind.length));
  },

  act(mission, session, action) {
    const step = mission.steps.find((candidate) => candidate.id === session.stepId);
    if (!step) return session;
    const message = step.type === 'message' ? step.message : undefined;
    switch (action.type) {
      case 'inspect': {
        if ((session.phase !== 'deciding' && session.phase !== 'reacting') || !message) return session;
        if (!message.spots.some((spot) => spot.kind === action.spot) || session.inspected.includes(action.spot)) return session;
        return { ...session, inspected: [...session.inspected, action.spot] };
      }
      case 'pause': {
        if (session.phase !== 'deciding' || !message || !message.spots.some((spot) => spot.kind === 'pressure')) return session;
        if (session.paused && session.inspected.includes('pressure')) return session;
        return { ...session, paused: true, inspected: session.inspected.includes('pressure') ? session.inspected : [...session.inspected, 'pressure'] };
      }
      case 'decide': {
        if (session.phase !== 'deciding' || !message) return session;
        if (action.decision === 'check-first') {
          const hasChecks = Boolean(message.checks?.length);
          if (session.choseToCheck && !hasChecks) return session;
          return { ...session, choseToCheck: true, phase: hasChecks ? 'checking' : 'deciding' };
        }
        return { ...session, phase: 'reacting', outcome: outcomeFor(message.truth, action.decision) };
      }
      case 'use-check': {
        if (session.phase !== 'checking' || !message?.checks?.some((check) => check.id === action.checkId) || session.usedCheckIds.includes(action.checkId)) return session;
        return { ...session, usedCheckIds: [...session.usedCheckIds, action.checkId] };
      }
      case 'finish-checking':
        return session.phase === 'checking' ? { ...session, phase: 'deciding' } : session;
      case 'choose': {
        if (session.phase !== 'deciding' || step.type !== 'story') return session;
        const choice = step.choices.find((candidate) => candidate.id === action.choiceId);
        return choice ? { ...session, phase: 'reacting', outcome: { kind: 'story-choice', choiceId: choice.id, helpful: choice.helpful } } : session;
      }
      case 'retry': {
        if (session.phase !== 'reacting') return session;
        const { outcome, ...base } = session;
        return outcome ? { ...base, phase: 'deciding' } : session;
      }
      case 'continue': {
        if (session.phase === 'summary') return { ...session, phase: 'finished' };
        if (session.phase !== 'reacting') return session;
        const correct = session.outcome.kind === 'spotted-scam' || session.outcome.kind === 'trusted-genuine';
        const spotOns = session.spotOns + (correct ? 1 : 0);
        const index = mission.steps.findIndex((candidate) => candidate.id === session.stepId);
        const next = mission.steps[index + 1];
        return next ? makeSession(mission, next.id, spotOns) : { ...session, phase: 'finished', spotOns };
      }
    }
  },

  recordProgress(profile, mission, session, today) {
    if (session.missionId !== mission.id || session.missionVersion !== mission.version) return profile;
    const previous = profile.missions.find((entry) => entry.missionId === mission.id);
    const atSummary = session.phase === 'summary' || session.phase === 'finished';
    // A play-through in progress still has a resumeStepId, which the summary clears. So reaching the summary
    // from one counts exactly once: its right calls join the lifetime total, and the round moves on.
    const justFinished = atSummary && previous?.resumeStepId != null;
    const round = (previous?.round ?? 0) + (justFinished ? 1 : 0);
    let next: MissionProgress;
    if (atSummary) {
      next = { missionId: mission.id, missionVersion: mission.version, state: 'completed', resumeStepId: null, resumeSpotOns: 0, round, completedOn: previous?.completedOn ?? today };
    } else if (previous?.state === 'completed') {
      next = { ...previous, missionVersion: mission.version, resumeStepId: session.stepId, resumeSpotOns: session.spotOns };
    } else {
      next = { missionId: mission.id, missionVersion: mission.version, state: 'started', resumeStepId: session.stepId, resumeSpotOns: session.spotOns, round, completedOn: null };
    }
    const same = previous && previous.missionId === next.missionId && previous.missionVersion === next.missionVersion && previous.state === next.state && previous.resumeStepId === next.resumeStepId && previous.resumeSpotOns === next.resumeSpotOns && previous.round === next.round && previous.completedOn === next.completedOn;
    const rewardExists = !atSummary || !mission.rewardId || profile.rewards.some((reward) => reward.rewardId === mission.rewardId);
    const spotOns = justFinished ? profile.spotOns + session.spotOns : profile.spotOns;
    if (same && rewardExists && spotOns === profile.spotOns) return profile;
    const missions = previous ? profile.missions.map((entry) => entry === previous ? next : entry) : [...profile.missions, next];
    const rewards = !atSummary || !mission.rewardId || rewardExists ? profile.rewards : [...profile.rewards, { rewardId: mission.rewardId, earnedOn: today }];
    return { ...profile, missions, rewards, spotOns };
  },
};
