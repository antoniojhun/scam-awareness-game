// @vitest-environment jsdom
// No shipped message is a phone call yet, so this renders a made-up one.
import { afterEach, describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { practiceMessageSchema, type MessageStep } from '../../app/src/contracts/content';
import type { MissionSession } from '../../app/src/contracts/game';
import MessageCard from '../../app/src/screens/mission/MessageCard';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => {};
const { act } = await import('react');

const step: MessageStep = {
  type: 'message',
  id: 'call',
  message: practiceMessageSchema.parse({
    id: 'call', channel: 'call', truth: 'scam', costume: 'tradie', trickster: 'fox',
    sender: 'Unknown caller', sentAt: 'Today 2:10 pm',
    body: 'I can fix your roof today.\n\nPay a deposit now.',
    spots: [
      { kind: 'sender', label: 'Who is calling', note: 'No business name.' },
      { kind: 'request', label: 'What they ask', quote: 'Pay a deposit now.', note: 'Money first.' },
    ],
    clues: ['Money first.'], explanation: 'Money first.', difficulty: 'easy',
    reactions: { safe: 'Got you.', scam: 'Oh.', 'check-first': 'Hm.' },
  }),
};
const session: MissionSession = {
  missionId: 'spot-the-scam', missionVersion: 1, stepId: 'call', inspected: ['sender', 'request'],
  usedCheckIds: [], choseToCheck: false, paused: false, spotOns: 0, phase: 'deciding',
};

const container = document.createElement('div');
const root = createRoot(container);
afterEach(() => act(async () => root.unmount()));

describe('the phone call screen', () => {
  it('shows a transcript with working parts, and nothing that looks like a chat or a call control', async () => {
    await act(async () => root.render(createElement(MessageCard, { step, session, onAction: () => {} })));

    const call = container.querySelector('.call')!;
    expect(call.querySelectorAll('.call-words p')).toHaveLength(2);
    expect(call.querySelector('button.spot-sender')!.textContent).toContain('Unknown caller');
    expect(call.textContent).toContain('Phone call');
    expect(call.textContent).toContain('Today 2:10 pm');
    expect(call.querySelector('[role="button"]')!.textContent).toContain('Pay a deposit now.');
    expect(container.querySelectorAll('.spot-note')).toHaveLength(2);
    expect(container.querySelector('.chat-reply, .chat-bubble, .back-arrow')).toBeNull();
    // The only real button on the call is the caller: no pretend Answer or Hang up.
    expect(call.querySelectorAll('button')).toHaveLength(1);
  });
});
