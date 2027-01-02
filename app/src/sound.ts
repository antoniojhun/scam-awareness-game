import type { MissionSession } from './contracts/game';

export type Sound = 'right' | 'wrong' | 'tip';

/** Which sound, if any, goes with a change of session. Sound is never the only signal. */
export function soundFor(before: MissionSession, after: MissionSession): Sound | null {
  if (after.phase === 'reacting' && before.phase !== 'reacting') {
    const { outcome } = after;
    const good =
      outcome.kind === 'spotted-scam' ||
      outcome.kind === 'trusted-genuine' ||
      (outcome.kind === 'story-choice' && outcome.helpful);
    return good ? 'right' : 'wrong';
  }
  if (after.stepId !== before.stepId) return null;
  const found =
    after.inspected.length > before.inspected.length ||
    after.usedCheckIds.length > before.usedCheckIds.length ||
    (after.paused && !before.paused) ||
    // Check first on a message with no checks stays where it is.
    (after.choseToCheck && !before.choseToCheck && after.phase === 'deciding');
  return found ? 'tip' : null;
}

interface Note {
  readonly pitch: number;
  /** Seconds after the sound begins, and how long the note lasts. */
  readonly at: number;
  readonly length: number;
  readonly volume: number;
}

const notes: Record<Sound, readonly Note[]> = {
  // One warm, low chord. Close enough together to be heard as a single sound, not as ringing.
  right: [
    { pitch: 262, at: 0, length: 0.3, volume: 0.06 },
    { pitch: 330, at: 0.03, length: 0.3, volume: 0.06 },
    { pitch: 392, at: 0.06, length: 0.3, volume: 0.06 },
  ],
  // One gentle falling note: kind, never a buzzer.
  wrong: [{ pitch: 220, at: 0, length: 0.25, volume: 0.09 }],
  // A quiet tap, because a player may hear several in a row.
  tip: [{ pitch: 330, at: 0, length: 0.06, volume: 0.03 }],
};

let context: AudioContext | null = null;

/** Call only from the player's tap, which browsers need before they allow sound. */
export function playSound(kind: Sound): void {
  try {
    context ??= new AudioContext();
    const audio = context;
    if (audio.state === 'suspended') void audio.resume().catch(() => {});
    for (const { pitch, at, length, volume } of notes[kind]) {
      const start = audio.currentTime + at;
      const tone = audio.createOscillator();
      const level = audio.createGain();
      // Softer and more wooden than the bell-like default.
      tone.type = 'triangle';
      tone.frequency.setValueAtTime(pitch, start);
      if (kind === 'wrong') tone.frequency.exponentialRampToValueAtTime(pitch * 0.75, start + length);
      // Up quickly, then fading away like a tap on wood. Ramps avoid clicks.
      level.gain.setValueAtTime(0, start);
      level.gain.linearRampToValueAtTime(volume, start + 0.01);
      level.gain.exponentialRampToValueAtTime(0.0001, start + length);
      tone.connect(level).connect(audio.destination);
      tone.start(start);
      tone.stop(start + length);
    }
  } catch {
    // No sound on this device, or it is blocked. The game shows everything, so play carries on.
  }
}
