// @vitest-environment jsdom
//
// Virtual screen-reader guard. Runs with `npm run check` (and in CI): it drives
// @guidepup/virtual-screen-reader — a screen-reader simulator over the DOM, no real
// VoiceOver, no macOS permissions — across the real screens, and asserts on what a
// blind player would actually hear. It is a fast, repeatable supplement to a by-hand
// pass on a real screen reader, never a replacement (see specs gate-1 T031).
import { afterEach, describe, expect, test } from 'vitest';
import { createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { virtual } from '@guidepup/virtual-screen-reader';
import { z } from 'zod';

import { getNamespaceText } from '../../app/src/i18n';
import { helpContactSchema, missionSchema, type MessageStep } from '../../app/src/contracts/content';
import type { MissionSession } from '../../app/src/contracts/game';
import MessageCard from '../../app/src/screens/mission/MessageCard';
import Decision from '../../app/src/screens/mission/Decision';
import Help from '../../app/src/screens/Help';
import About from '../../app/src/screens/About';
import missionJson from '../../content/missions/spot-the-scam/en-AU.json';
import helpJson from '../../content/help/AU.json';

// React's test helper needs this flag, and jsdom does not implement scrollIntoView
// (a couple of screens call it on reveal). Neither affects what is announced.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => {};

// act is dynamically imported so this stays a plain .ts file with no JSX.
const { act } = await import('react');

const mission = missionSchema.parse(missionJson);
const messageStep = mission.steps.find((step): step is MessageStep => step.type === 'message');
if (!messageStep) throw new Error('the spot-the-scam mission has no message step to render');

// A fresh play-through sitting on the first message, before any choice.
const decidingSession: MissionSession = {
  missionId: mission.id,
  missionVersion: mission.version,
  stepId: messageStep.id,
  inspected: [],
  usedCheckIds: [],
  choseToCheck: false,
  paused: false,
  spotOns: 0,
  phase: 'deciding',
};

const contacts = z.array(helpContactSchema).parse(helpJson);
const noop = () => {};

let mounted: { root: Root; container: HTMLElement } | null = null;

async function render(node: ReactNode): Promise<HTMLElement> {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(node);
  });
  mounted = { root, container };
  return container;
}

afterEach(async () => {
  if (!mounted) return;
  const { root, container } = mounted;
  await act(async () => {
    root.unmount();
  });
  container.remove();
  mounted = null;
});

// Walk the whole container with the virtual screen reader and return everything it says.
async function spokenText(container: HTMLElement): Promise<string> {
  await virtual.start({ container });
  try {
    for (let step = 0; step < 200; step += 1) {
      await virtual.next();
      const active = (virtual as unknown as { activeNode: Node | null }).activeNode;
      if (active === container || active === null) break;
    }
    return (await virtual.spokenPhraseLog()).join('\n');
  } finally {
    await virtual.stop();
  }
}

describe('what a screen reader announces', () => {
  test('the choices are read by their words, and their icons stay silent', async () => {
    const container = await render(
      createElement(Decision, { step: messageStep, session: decidingSession, onAction: noop }),
    );
    const spoken = await spokenText(container);

    for (const key of ['dodge', 'trust', 'check'] as const) {
      expect(spoken).toContain(getNamespaceText('mission', key));
    }
    // The emoji on the three buttons are decorative (aria-hidden) and must not be spoken.
    for (const icon of ['🚪', '↪️', '🔎']) {
      expect(spoken).not.toContain(icon);
    }
  });

  test('the message announces that it is only practice', async () => {
    const container = await render(
      createElement(MessageCard, { step: messageStep, session: decidingSession, onAction: noop }),
    );
    const spoken = await spokenText(container);

    // The full note is read; the bare visible "Practice" badge is aria-hidden.
    expect(spoken).toContain(getNamespaceText('mission', 'practiceNote'));
  });

  test('the help screen reads its heading, every contact, and a plain Close button', async () => {
    const container = await render(createElement(Help, { contacts, onClose: noop, onAbout: noop }));
    const spoken = await spokenText(container);

    expect(spoken).toContain(getNamespaceText('help', 'heading'));
    expect(spoken).toContain(getNamespaceText('help', 'close'));
    for (const contact of contacts) {
      expect(spoken).toContain(contact.name);
    }
    // The ✕ glyph on the Close button is decorative and must not be spoken.
    expect(spoken).not.toContain('✕');
  });

  test('the about screen reads its heading, the real-help action, and a plain Close button', async () => {
    const container = await render(createElement(About, { onClose: noop, onRealHelp: noop }));
    const spoken = await spokenText(container);

    expect(spoken).toContain(getNamespaceText('about', 'heading'));
    expect(spoken).toContain(getNamespaceText('about', 'realHelpCta'));
    expect(spoken).toContain(getNamespaceText('about', 'close'));
    // The ✕ glyph on the Close button is decorative and must not be spoken.
    expect(spoken).not.toContain('✕');
  });
});
