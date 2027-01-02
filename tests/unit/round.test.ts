import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Mission } from '../../app/src/contracts/content';
import { roundOf } from '../../app/src/engine/round';

/** A mission with ids s0.. for scams and g0.. for genuine messages, mixed through the file. */
function synthetic(scams: number, genuine: number): Mission {
  const step = (id: string, truth: 'scam' | 'genuine') => ({ type: 'message', id, message: { id, truth } });
  const messages = Array.from({ length: Math.max(scams, genuine) }, (_, i) => [
    ...(i < scams ? [step(`s${i}`, 'scam')] : []),
    ...(i < genuine ? [step(`g${i}`, 'genuine')] : []),
  ]).flat();
  return {
    id: 'spot-the-scam',
    steps: [...messages, { type: 'story', id: 'story' }, { type: 'summary', id: 'end' }],
  } as unknown as Mission;
}

const ids = (mission: Mission) =>
  mission.steps.flatMap((step) => (step.type === 'message' ? [step.id] : []));
const count = (mission: Mission, letter: string) => ids(mission).filter((id) => id.startsWith(letter)).length;
const seenIn = (mission: Mission, rounds: number) =>
  new Set(Array.from({ length: rounds }, (_, n) => ids(roundOf(mission, n))).flat());

const real = JSON.parse(readFileSync('content/missions/spot-the-scam/en-AU.json', 'utf8')) as Mission;

describe('roundOf', () => {
  const twelve = synthetic(12, 7);

  it('gives 5 scams and 3 genuine, with no repeats, in file order, then the other steps', () => {
    for (let round = 0; round < 30; round++) {
      const picked = roundOf(twelve, round);
      expect(ids(picked)).toHaveLength(8);
      expect(new Set(ids(picked)).size).toBe(8);
      expect([count(picked, 's'), count(picked, 'g')]).toEqual([5, 3]);
      expect(picked.steps).toEqual(twelve.steps.filter((step) => picked.steps.includes(step)));
      expect(picked.steps.slice(-2).map((step) => step.id)).toEqual(['story', 'end']);
    }
  });

  it('picks the promised indexes', () => {
    expect(ids(roundOf(twelve, 0))).toEqual(['s0', 'g0', 's3', 'g3', 's5', 'g6', 's8', 's10']);
  });

  it('does not change its input, and gives the same round every time', () => {
    const before = JSON.stringify(twelve);
    expect(roundOf(twelve, 2)).toEqual(roundOf(twelve, 2));
    expect(JSON.stringify(twelve)).toBe(before);
  });

  it('returns a mission with 8 or fewer messages unchanged', () => {
    for (const small of [synthetic(5, 3), synthetic(1, 1), synthetic(0, 0)]) {
      expect(roundOf(small, 4)).toBe(small);
    }
  });

  it('shows every visitor within 3 rounds of 12 scams and 7 genuine', () => {
    expect(seenIn(twelve, 3).size).toBe(19);
  });

  it('stays distinct and reaches everyone when a stride shares a factor with the count', () => {
    for (const mission of [synthetic(9, 4), synthetic(10, 6), synthetic(15, 9), synthetic(8, 2)]) {
      for (let round = 0; round < 20; round++) {
        const picked = roundOf(mission, round);
        expect(new Set(ids(picked)).size).toBe(ids(picked).length);
        expect(count(picked, 's')).toBe(5);
        expect(count(picked, 'g')).toBe(Math.min(3, count(mission, 'g')));
      }
      expect(seenIn(mission, 12).size).toBe(ids(mission).length);
    }
  });

  it('plays the shipped mission: at most 8 visitors, both kinds, all seen within 3 rounds', () => {
    const picked = roundOf(real, 0);
    expect(ids(picked).length).toBeLessThanOrEqual(8);
    expect(new Set(picked.steps.flatMap((s) => (s.type === 'message' ? [s.message.truth] : []))).size).toBe(2);
    expect(seenIn(real, 3).size).toBe(ids(real).length);
  });
});
