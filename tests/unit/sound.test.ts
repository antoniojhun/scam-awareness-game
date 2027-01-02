import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MissionSession, Outcome } from '../../app/src/contracts/game';
import { playSound, soundFor } from '../../app/src/sound';

const deciding: MissionSession = {
  missionId: 'spot-the-scam', missionVersion: 1, stepId: 'one', inspected: [], usedCheckIds: [],
  choseToCheck: false, paused: false, spotOns: 0, phase: 'deciding',
};
const reacting = (outcome: Outcome): MissionSession => ({ ...deciding, phase: 'reacting', outcome });

describe('soundFor', () => {
  it('sounds right on entering a good result', () => {
    const good: Outcome[] = [
      { kind: 'spotted-scam' },
      { kind: 'trusted-genuine' },
      { kind: 'story-choice', choiceId: 'a', helpful: true },
    ];
    for (const outcome of good) expect(soundFor(deciding, reacting(outcome))).toBe('right');
  });

  it('sounds wrong on entering any other result', () => {
    const other: Outcome[] = [
      { kind: 'fooled' },
      { kind: 'turned-away-genuine' },
      { kind: 'story-choice', choiceId: 'b', helpful: false },
    ];
    for (const outcome of other) expect(soundFor(deciding, reacting(outcome))).toBe('wrong');
  });

  it('ticks when something new is found on the same step', () => {
    expect(soundFor(deciding, { ...deciding, inspected: ['sender'] })).toBe('tip');
    const result = reacting({ kind: 'fooled' });
    expect(soundFor(result, { ...result, inspected: ['sender'] })).toBe('tip');
    const checking: MissionSession = { ...deciding, phase: 'checking', choseToCheck: true };
    expect(soundFor(checking, { ...checking, usedCheckIds: ['official'] })).toBe('tip');
    expect(soundFor(deciding, { ...deciding, paused: true, inspected: ['pressure'] })).toBe('tip');
    // Check first on a message with no checks stays in deciding.
    expect(soundFor(deciding, { ...deciding, choseToCheck: true })).toBe('tip');
  });

  it('is quiet otherwise', () => {
    const checking: MissionSession = { ...deciding, phase: 'checking', choseToCheck: true };
    expect(soundFor(deciding, deciding)).toBeNull();
    expect(soundFor(deciding, checking)).toBeNull();
    expect(soundFor(checking, { ...checking, phase: 'deciding' })).toBeNull();
    expect(soundFor(reacting({ kind: 'fooled' }), deciding)).toBeNull();
    expect(soundFor(reacting({ kind: 'fooled' }), { ...deciding, stepId: 'two' })).toBeNull();
    expect(soundFor({ ...deciding, inspected: ['sender'] }, { ...deciding, stepId: 'two' })).toBeNull();
  });
});

describe('playSound', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('starts and stops every note when audio works', async () => {
    const tones: { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }[] = [];
    const levels: ReturnType<typeof param>[] = [];
    const param = () => ({ setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() });
    const node = <T extends object>(extra: T) => ({ ...extra, connect: (next: unknown) => next });
    vi.stubGlobal('AudioContext', class {
      state = 'running';
      currentTime = 0;
      destination = {};
      createGain() {
        const gain = param();
        levels.push(gain);
        return node({ gain });
      }
      createOscillator() {
        const tone = node({ frequency: param(), start: vi.fn(), stop: vi.fn() });
        tones.push(tone);
        return tone;
      }
    });
    // A fresh copy, because the real one keeps its audio context between sounds.
    vi.resetModules();
    const fresh = await import('../../app/src/sound');
    for (const [kind, count] of [['right', 3], ['wrong', 1], ['tip', 1]] as const) {
      tones.length = 0;
      levels.length = 0;
      fresh.playSound(kind);
      expect(tones).toHaveLength(count);
      // Loud enough to hear, then back to silence.
      for (const level of levels) {
        expect(level.linearRampToValueAtTime.mock.calls[0]![0]).toBeGreaterThan(0.01);
        expect(level.exponentialRampToValueAtTime.mock.calls[0]![0]).toBeLessThan(0.001);
      }
      expect(levels).toHaveLength(count);
      for (const tone of tones) {
        expect(tone.start).toHaveBeenCalledOnce();
        expect(tone.stop.mock.calls[0]![0]).toBeGreaterThan(tone.start.mock.calls[0]![0]);
      }
    }
  });

  it('never throws when audio is missing or broken', () => {
    expect(() => playSound('right')).not.toThrow();
    vi.stubGlobal('AudioContext', class { constructor() { throw new Error('blocked'); } });
    expect(() => playSound('wrong')).not.toThrow();
  });
});
