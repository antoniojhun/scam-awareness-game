import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkContentFiles, type ContentFile } from './check';

const root = process.cwd();
const fixtureDir = join(root, 'tests/content/fixtures/good');
const goodPath = join(fixtureDir, 'spot-the-scam.en-AU.json');
const good = readFileSync(goodPath, 'utf8');
const organisations = JSON.parse(readFileSync(join(root, 'tests/content/real-organisations.json'), 'utf8')) as string[];
const releaseMode = process.env.CONTENT_RELEASE === '1';
const goodFiles: ContentFile[] = [
  { file: 'content/missions/spot-the-scam/en-AU.json', contents: good },
  { file: 'content/rewards.json', contents: '[{"id":"first-badge","kind":"achievement","name":"First badge"}]' },
];

function parsedGood(): Record<string, unknown> { return JSON.parse(good) as Record<string, unknown>; }
function check(contents: string, file = 'content/missions/spot-the-scam/en-AU.json', extra: ContentFile[] = goodFiles.slice(1), release = false) {
  return checkContentFiles([{ file, contents }, ...extra], organisations, { release, today: '2026-12-24' });
}
function expectRule(contents: string, rule: string, file?: string, extra?: ContentFile[], release = false) {
  expect(check(contents, file, extra, release).map((problem) => problem.rule)).toContain(rule);
}

function collectContentFiles(folder: string): ContentFile[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    return entry.isDirectory() ? collectContentFiles(path) : entry.name.endsWith('.json')
      ? [{ file: path.slice(root.length + 1), contents: readFileSync(path, 'utf8') }]
      : [];
  });
}

describe('content checks', () => {
  it('checks repository content and requires missions for a release', () => {
    const files = collectContentFiles(join(root, 'content'));
    expect(checkContentFiles(files, organisations, { release: releaseMode, today: new Date().toISOString().slice(0, 10) })).toEqual([]);
  });
  it('accepts the good fixture', () => {
    expect(check(good)).toEqual([]);
    const fixtures = readdirSync(fixtureDir);
    expect(fixtures).toContain('spot-the-scam.en-AU.json');
  });

  it('reports invalid JSON and schema, including unknown/free-text step fields', () => {
    expectRule('{ nope', 'json');
    const bad = parsedGood();
    bad.steps = [{ type: 'free-text', id: 'answer', prompt: 'Type here' }];
    expectRule(JSON.stringify(bad), 'schema');
    const unknown = parsedGood();
    (unknown.steps as Record<string, unknown>[])[0]!.typedAnswer = true;
    expectRule(JSON.stringify(unknown), 'schema');
  });

  it('requires a scam and a genuine message unless the mission is story-only', () => {
    // The schema reports message balance when a mission contains only one truth.
    const bad = parsedGood();
    bad.steps = [
      { type: 'message', id: 'only-scam', message: { id: 'only-scam', channel: 'text', truth: 'scam', costume: 'courier', trickster: 'fox', sender: 'Visitor', sentAt: 'Today', body: 'Hello', spots: [{ kind: 'sender', label: 'Sender', note: 'Check it.' }], clues: ['Unexpected'], explanation: 'Unexpected.', difficulty: 'easy', reactions: { safe: 'No', scam: 'Yes', 'check-first': 'Check.' } } },
      { type: 'summary', id: 'end', title: 'Done', takeaway: 'Check.' },
    ];
    expectRule(JSON.stringify(bad), 'schema');
  });

  it('rejects links, outside addresses and markup in mission text, while example domains are display-safe', () => {
    const bad = parsedGood();
    ((bad.steps as Record<string, unknown>[])[0]!).situation = 'Go to https://bad.example/path';
    expectRule(JSON.stringify(bad), 'links-addresses-markup');
    const safe = parsedGood();
    ((safe.steps as Record<string, unknown>[])[0]!).situation = 'The pretend site is example.invalid';
    expect(check(JSON.stringify(safe))).toEqual([]);
  });

  it('rejects real organisation names and accepts them in help and sources', () => {
    const bad = parsedGood();
    ((bad.steps as Record<string, unknown>[])[0]!).situation = 'A message from Google arrived.';
    expectRule(JSON.stringify(bad), 'organisations');
    const help: ContentFile = { file: 'content/help/AU.json', contents: '[{"id":"help","country":"AU","name":"Commonwealth Bank","purpose":"Help","phone":"1800123456","checkedOn":"2026-01-01"}]' };
    expect(check(good, undefined, [...goodFiles.slice(1), help])).toEqual([]);
  });

  it('requires the mission path to match its id and locale', () => {
    expectRule(good, 'file-path', 'content/missions/wrong/ko.json');
  });

  it('requires a rewardId to exist in content/rewards.json', () => {
    const bad = parsedGood(); bad.rewardId = 'missing';
    expectRule(JSON.stringify(bad), 'rewardId');
  });

  it('keeps translations structurally aligned with en-AU', () => {
    const translated = parsedGood(); translated.locale = 'ko';
    (translated.steps as Record<string, unknown>[])[0]!.choices = [{ id: 'different', label: '확인', effect: '확인합니다', helpful: true }, { id: 'ignore', label: '기다리기', effect: '기다립니다', helpful: false }];
    const baseline: ContentFile = { file: 'content/missions/spot-the-scam/en-AU.json', contents: good };
    const korean: ContentFile = { file: 'content/missions/spot-the-scam/ko.json', contents: JSON.stringify(translated) };
    expect(checkContentFiles([baseline, korean, ...goodFiles.slice(1)], organisations).map((p) => p.rule)).toContain('translation-structure');
  });

  it('is not fooled by a pretend address next to a real one', () => {
    const withText = (title: string) => JSON.stringify({ ...parsedGood(), title });
    expectRule(withText('Compare parcel.example with evil-site.com'), 'links-addresses-markup');
    expectRule(withText('Write to help@evil-site.com or help@parcel.example'), 'links-addresses-markup');
    expect(check(withText('Write to help@parcel.example'))).toEqual([]);
  });

  it('allows only phone numbers reserved for fiction', () => {
    const withText = (title: string) => JSON.stringify({ ...parsedGood(), title });
    for (const number of ['0491 570 006', '+61 491 570 006', '1800 975 707', '(02) 5550 1234']) {
      expect(check(withText(`Message from ${number}`)), number).toEqual([]);
    }
    for (const number of ['0412 345 678', '1800 123 456', '(02) 9999 1234']) {
      expectRule(withText(`Message from ${number}`), 'links-addresses-markup');
    }
  });

  it('does not mistake ordinary words for organisations', () => {
    expect(check(JSON.stringify({ ...parsedGood(), title: '온라인 쇼핑 메시지' }))).toEqual([]);
    expectRule(JSON.stringify({ ...parsedGood(), title: '카카오에서 온 메시지' }), 'organisations');
  });

  it('checks reward names for organisations too', () => {
    const rewards = [{ file: 'content/rewards.json', contents: '[{"id":"first-badge","kind":"avatar","name":"Google hat"}]' }];
    expectRule(good, 'organisations', undefined, rewards);
  });

  it('rejects a translation without its English original, or from another version', () => {
    const korean = (change: object) => JSON.stringify({ ...parsedGood(), locale: 'ko', ...change });
    const path = 'content/missions/spot-the-scam/ko.json';
    expectRule(korean({}), 'translation-structure', path);
    expectRule(korean({ version: 99 }), 'translation-structure', path, goodFiles);
    expect(check(korean({}), path, goodFiles)).toEqual([]);
    const steps = structuredClone(parsedGood().steps) as { message?: { id: string } }[];
    const message = steps.find((step) => step.message)?.message;
    if (message) message.id = 'renamed';
    else throw new Error('The good fixture needs a message step.');
    expectRule(korean({ steps }), 'translation-structure', path, goodFiles);
  });

  it('runs approval and review freshness checks only in release mode', () => {
    const bad = parsedGood(); bad.status = 'reviewed'; bad.reviewer = 'Reviewer'; bad.reviewedOn = '2020-01-01'; bad.sources = [{ title: 'Example', url: 'https://example.com/source', readOn: '2026-01-01' }];
    expect(check(JSON.stringify(bad))).toEqual([]);
    expectRule(JSON.stringify(bad), 'release-status', undefined, goodFiles.slice(1), true);
    expectRule(JSON.stringify(bad), 'release-review-date', undefined, goodFiles.slice(1), true);
    expect(checkContentFiles([], organisations, { release: true, today: '2026-12-24' }).map((p) => p.rule)).toContain('release-missions-required');
  });
});

// Phase 2 check-up reuse is deliberately out of scope; this check covers missions, help and rewards.
