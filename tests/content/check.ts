import {
  helpContactSchema,
  isReviewCurrent,
  missionSchema,
  rewardItemSchema,
} from '../../app/src/contracts/content';

export type ContentFile = { file: string; contents: string };
export type ContentProblem = { file: string; rule: string; message: string };

const locales = ['en-AU', 'ko', 'ja', 'zh-Hans'] as const;
const linkOrAddress = /(?:https?:\/\/|www\.)\S+|\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b|\b(?:[a-z0-9-]+\.)+[a-z]{2,}\b|\+?\d[\d ()-]{6,}\d/i;
const markup = /<\/?[a-z][^>]*>|\[[^\]]+\]\([^)]+\)/i;

const exampleAddress = /(?:[\w.+-]+@)?(?:[a-z0-9-]+\.)+(?:example|test|invalid)(?![\w.-]*\w)/gi;
const isoDate = /\b\d{4}-\d{2}-\d{2}\b/g;
const phoneNumber = /\+?\(?\d[\d ()-]{6,}\d/g;

/**
 * Australian numbers set aside for fiction, so a practice message can never show a real one.
 * https://www.acma.gov.au/phone-numbers-use-tv-shows-films-and-creative-works (read 2026-12-24)
 */
const fictionalMobiles = new Set(
  ('570006 570156 570157 570158 570159 570110 570313 570737 571266 571491 571804 572549 ' +
    '572665 572983 573770 573087 574118 574632 575254 575789 576398 576801 577426 577644 ' +
    '578957 578148 578888 579212 579760 579455').split(' ').map((end) => `0491${end}`),
);
const fictionalFreephones = new Set([
  '1800160401', '1800975707', '1800975708', '1800975709', '1800975710', '1800975711',
]);

function isFictionalNumber(text: string): boolean {
  const digits = text.replace(/\D/g, '').replace(/^61/, '0');
  return (
    fictionalMobiles.has(digits) ||
    fictionalFreephones.has(digits) ||
    /^0[2378](?:5550|7010)\d{4}$/.test(digits)
  );
}

/** Removes what is safe to show, so anything address-like left over is a problem. */
function withoutSafeExamples(text: string): string {
  return text
    .replace(isoDate, ' ')
    .replace(exampleAddress, ' ')
    .replace(phoneNumber, (number) => (isFictionalNumber(number) ? ' ' : number));
}

function parse(file: string, contents: string, rule: string, problems: ContentProblem[]): unknown {
  try {
    return JSON.parse(contents) as unknown;
  } catch {
    problems.push({ file, rule, message: 'File is not valid JSON.' });
    return undefined;
  }
}

function walkText(value: unknown, visit: (text: string) => void): void {
  if (typeof value === 'string') visit(value);
  else if (Array.isArray(value)) value.forEach((item) => walkText(item, visit));
  else if (value && typeof value === 'object') Object.values(value).forEach((item) => walkText(item, visit));
}

/**
 * What every language must share. The channel and the parts to look at may differ, because each
 * language follows the messages its own players really get.
 */
function translationShape(mission: Record<string, unknown>): unknown {
  const steps = Array.isArray(mission.steps) ? mission.steps : [];
  return steps.map((step) => {
    if (!step || typeof step !== 'object') return null;
    const item = step as Record<string, unknown>;
    if (item.type === 'message' && item.message && typeof item.message === 'object') {
      const message = item.message as Record<string, unknown>;
      return { id: item.id, type: item.type, messageId: message.id, truth: message.truth, checks: Array.isArray(message.checks) ? message.checks.map((c) => ({ id: (c as Record<string, unknown>).id, independent: (c as Record<string, unknown>).independent })).sort((a, b) => String(a.id).localeCompare(String(b.id))) : [] };
    }
    if (item.type === 'story') {
      const choices = Array.isArray(item.choices) ? item.choices as Record<string, unknown>[] : [];
      return { id: item.id, type: item.type, choices: choices.map((c) => ({ id: c.id, helpful: c.helpful })).sort((a, b) => String(a.id).localeCompare(String(b.id))) };
    }
    return { id: item.id, type: item.type };
  });
}

/** Checks supplied content files without reading the filesystem or consulting the clock. */
export function checkContentFiles(
  files: ContentFile[],
  organisations: string[],
  options: { release?: boolean; today?: string } = {},
): ContentProblem[] {
  const problems: ContentProblem[] = [];
  const parsed = new Map<string, unknown>();
  for (const { file, contents } of files) {
    if (file === 'tests/content/real-organisations.json') continue;
    parsed.set(file, parse(file, contents, 'json', problems));
  }
  const rewardsFile = files.find(({ file }) => file === 'content/rewards.json');
  const rewardIds = new Set<string>();
  if (rewardsFile) {
    const rewards = parsed.get(rewardsFile.file);
    if (!Array.isArray(rewards)) problems.push({ file: rewardsFile.file, rule: 'schema', message: 'Rewards must be a JSON array.' });
    else rewards.forEach((reward, index) => {
      const result = rewardItemSchema.safeParse(reward);
      if (!result.success) problems.push({ file: rewardsFile.file, rule: 'schema', message: `Reward ${index + 1} does not match the reward schema.` });
      else {
        rewardIds.add(result.data.id);
        if (organisations.some((name) => wholeWordOrganisation(result.data.name, name))) {
          problems.push({ file: rewardsFile.file, rule: 'organisations', message: `Reward ${index + 1} names a real organisation.` });
        }
      }
    });
  }

  const missions = files.filter(({ file }) => file.startsWith('content/missions/') && file.endsWith('.json'));
  const english = new Map<string, Record<string, unknown>>();
  for (const { file } of missions) {
    const data = parsed.get(file);
    if (!data || typeof data !== 'object' || Array.isArray(data)) continue;
    const mission = data as Record<string, unknown>;
    const match = file.match(/^content\/missions\/([^/]+)\/([^/]+)\.json$/);
    if (!match || mission.id !== match[1] || mission.locale !== match[2] || !locales.includes(match[2] as typeof locales[number])) {
      problems.push({ file, rule: 'file-path', message: 'Mission id and locale must match its content path.' });
    }
    const result = missionSchema.safeParse(data);
    if (!result.success) problems.push({ file, rule: 'schema', message: `Mission does not match the content schema (${result.error.issues.map((i) => i.path.join('.') || 'root').join(', ')}).` });
    if (mission.locale === 'en-AU' && typeof mission.id === 'string') english.set(mission.id, mission);
    if (typeof mission.rewardId === 'string' && rewardsFile && !rewardIds.has(mission.rewardId)) {
      problems.push({ file, rule: 'rewardId', message: 'Mission rewardId does not exist in content/rewards.json.' });
    }
    if (typeof mission.rewardId === 'string' && !rewardsFile) {
      problems.push({ file, rule: 'rewardId', message: 'Mission has a rewardId but content/rewards.json is missing.' });
    }
    const checked = { ...mission, sources: [] };
    try { walkText(checked, (text) => {
      const hasProtocolOrMarkupLink = /(?:https?:\/\/|www\.)\S+|\[[^\]]+\]\([^)]+\)/i.test(text);
      const hasNonExampleAddress = linkOrAddress.test(withoutSafeExamples(text));
      if (hasProtocolOrMarkupLink || hasNonExampleAddress || markup.test(text)) {
        problems.push({ file, rule: 'links-addresses-markup', message: 'Message or mission text contains a link, outside address, or markup.' });
        throw new StopWalk();
      }
      if (organisations.some((name) => wholeWordOrganisation(text, name))) {
        problems.push({ file, rule: 'organisations', message: 'Text contains a real organisation name.' });
        throw new StopWalk();
      }
    }); } catch (error) { if (!(error instanceof StopWalk)) throw error; }
    if (options.release) {
      if (mission.status !== 'approved') problems.push({ file, rule: 'release-status', message: 'Release missions must be approved.' });
      if (typeof mission.reviewedOn !== 'string' || !isReviewCurrent(mission.reviewedOn, options.today ?? new Date().toISOString().slice(0, 10))) {
        problems.push({ file, rule: 'release-review-date', message: 'Mission review must be within the past 12 months.' });
      }
    }
  }
  for (const { file } of missions) {
    const data = parsed.get(file);
    if (!data || typeof data !== 'object' || Array.isArray(data)) continue;
    const mission = data as Record<string, unknown>;
    if (mission.locale === 'en-AU' || typeof mission.id !== 'string') continue;
    const baseline = english.get(mission.id);
    if (!baseline) {
      problems.push({ file, rule: 'translation-structure', message: 'Translation has no en-AU original.' });
    } else if (baseline.version !== mission.version || baseline.rewardId !== mission.rewardId) {
      problems.push({ file, rule: 'translation-structure', message: 'Translation version and rewardId must match en-AU.' });
    } else if (JSON.stringify(translationShape(mission)) !== JSON.stringify(translationShape(baseline))) {
      problems.push({ file, rule: 'translation-structure', message: 'Translation steps, answers, ids, choices and checks must match en-AU.' });
    }
  }
  for (const { file } of files.filter(({ file }) => file.startsWith('content/help/') && file.endsWith('.json'))) {
    const data = parsed.get(file);
    const contacts = Array.isArray(data) ? data : [data];
    contacts.forEach((contact, index) => {
      if (!helpContactSchema.safeParse(contact).success) problems.push({ file, rule: 'schema', message: `Help contact ${index + 1} does not match the help schema.` });
    });
  }
  if (options.release && missions.length === 0) problems.push({ file: 'content/missions', rule: 'release-missions-required', message: 'Release checks require at least one mission.' });
  return problems;
}

class StopWalk extends Error {}

function wholeWordOrganisation(text: string, name: string): boolean {
  if (!name) return false;
  if (/^[\p{Script=Hangul}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+$/u.test(name)) return text.toLocaleLowerCase().includes(name.toLocaleLowerCase());
  return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escapeRegExp(name)}(?:$|[^\\p{L}\\p{N}])`, 'iu').test(text);
}

function escapeRegExp(value: string): string { return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
