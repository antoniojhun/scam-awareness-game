import type { Mission } from '../contracts/content';

const SCAMS_PER_ROUND = 5;
const GENUINE_PER_ROUND = 3;
const SCAM_STRIDE = 5;
const GENUINE_STRIDE = 3;

const shared = (a: number, b: number): number => (b === 0 ? a : shared(b, a % b));

/**
 * Round n's share of `ids`: `size` of them, stepping by `stride` so that later rounds bring the
 * rest. The stride must share no factor with the count, or a round could repeat a visitor.
 */
function pick(ids: readonly string[], round: number, size: number, stride: number): string[] {
  if (ids.length === 0) return [];
  let step = stride;
  while (shared(step, ids.length) !== 1) step++;
  return Array.from({ length: size }, (_, i) => ids[((size * round + i) * step) % ids.length]!);
}

/**
 * The mission as played in one round: 5 scams and 3 genuine messages, plus every other step,
 * in file order. A mission with 8 or fewer messages is returned unchanged.
 */
export function roundOf(mission: Mission, round: number): Mission {
  const messages = mission.steps.flatMap((step) => (step.type === 'message' ? [step] : []));
  if (messages.length <= SCAMS_PER_ROUND + GENUINE_PER_ROUND) return mission;
  const idsOf = (truth: 'scam' | 'genuine') =>
    messages.filter((step) => step.message.truth === truth).map((step) => step.id);
  const picked = new Set([
    ...pick(idsOf('scam'), round, SCAMS_PER_ROUND, SCAM_STRIDE),
    ...pick(idsOf('genuine'), round, GENUINE_PER_ROUND, GENUINE_STRIDE),
  ]);
  return { ...mission, steps: mission.steps.filter((step) => step.type !== 'message' || picked.has(step.id)) };
}
