import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { brand } from '../../app/src/config/brand';
import { deviceLocale, languages } from '../../app/src/content';
import { changeLanguage, getNamespaceText, getText } from '../../app/src/i18n';
import { nicknameIdSchema } from '../../app/src/contracts/progress';

afterEach(async () => {
  vi.unstubAllGlobals();
  await changeLanguage('en-AU');
});

describe('brand and translations', () => {
  it('uses the product name from the brand config', () => {
    expect(brand.productName).toBe('Nice Try, Mate');
  });

  it('falls back to Australian English when a locale has no translation', async () => {
    await changeLanguage('ja');
    expect(getText('app.avatar')).toBe('My character');
  });

  it('updates the document language when the locale changes', async () => {
    const documentStub = { documentElement: { lang: '' } };
    vi.stubGlobal('document', documentStub);
    await changeLanguage('zh-Hans');
    expect(documentStub.documentElement.lang).toBe('zh-Hans');
  });

  it('provides a display name for every saved nickname id', () => {
    for (const nicknameId of nicknameIdSchema.options) {
      expect(getText(`nickname.${nicknameId}`)).not.toBe(`nickname.${nicknameId}`);
    }
  });

  it('ends the mission with an actionable recap in every language', async () => {
    for (const { locale } of languages) {
      await changeLanguage(locale);
      for (const key of ['recapTitle', 'recapLinks', 'recapCompany', 'recapDates']) {
        expect(getNamespaceText('result', key), `${locale} result:${key}`).toMatch(/\S/);
      }
    }
  });

  it('shows the shared signs and what to do after being caught in every language', async () => {
    for (const { locale } of languages) {
      await changeLanguage(locale);
      for (const key of [
        'flagsTitle',
        'flagRush',
        'flagSecret',
        'flagPayment',
        'flagPromise',
        'caughtTitle',
        'caughtIntro',
        'caughtStop',
        'caughtBank',
        'caughtIdcare',
        'caughtReport',
        'caughtCta',
      ]) {
        expect(getNamespaceText('result', key), `${locale} result:${key}`).toMatch(/\S/);
      }
    }
  });

  it('offers a "play again" path in every language', async () => {
    for (const { locale } of languages) {
      await changeLanguage(locale);
      expect(getNamespaceText('result', 'playAgain'), `${locale} result:playAgain`).toMatch(/\S/);
    }
  });

  it('explains the game for players and institutions in every language', async () => {
    for (const { locale } of languages) {
      await changeLanguage(locale);
      for (const key of [
        'link',
        'heading',
        'why',
        'how',
        'habit',
        'noData',
        'group',
        'realHelp',
        'realHelpCta',
        'close',
      ]) {
        expect(getNamespaceText('about', key), `${locale} about:${key}`).toMatch(/\S/);
      }
    }
  });

  it('tells the About story in its own words in Korean and Chinese', async () => {
    const keys = ['why', 'how', 'habit', 'noData', 'group', 'realHelp'];
    const read = () => keys.map((key) => getNamespaceText('about', key));
    await changeLanguage('en-AU');
    const english = read();
    for (const locale of ['ko', 'zh-Hans'] as const) {
      await changeLanguage(locale);
      read().forEach((text, index) => {
        expect(text, `${locale} about:${keys[index]}`).not.toBe(english[index]);
      });
    }
  });

  it('has the same texts and blanks to fill in every language', () => {
    const texts = (locale: string, name: string) => {
      const found: Record<string, string[]> = {};
      const walk = (value: unknown, path: string) => {
        if (typeof value === 'string') found[path] = (value.match(/\{\w+\}/g) ?? []).sort();
        else for (const [key, item] of Object.entries(value as object)) walk(item, `${path}.${key}`);
      };
      walk(JSON.parse(readFileSync(`app/src/i18n/${locale}/${name}`, 'utf8')), name);
      return found;
    };
    for (const { locale } of languages) {
      for (const name of readdirSync('app/src/i18n/en-AU')) {
        expect(texts(locale, name), `${locale} ${name}`).toEqual(texts('en-AU', name));
      }
    }
  });

  it('starts in the device language when the game has it', () => {
    expect(deviceLocale(['ko-KR', 'en-US'])).toBe('ko');
    expect(deviceLocale(['zh-CN'])).toBe('zh-Hans');
    expect(deviceLocale(['zh-Hans-AU'])).toBe('zh-Hans');
    expect(deviceLocale(['zh-TW', 'en-AU'])).toBe('en-AU');
    expect(deviceLocale(['fr-FR', 'ko'])).toBe('ko');
    expect(deviceLocale(['fr-FR'])).toBe('en-AU');
  });
});
