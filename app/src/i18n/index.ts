import i18next from 'i18next';
import { useSyncExternalStore } from 'react';
import type { Locale } from '../contracts/content';
import common from './en-AU/common.json';

type TranslationTree<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${TranslationTree<T[K]>}`;
}[keyof T & string];

export type CommonTextKey = TranslationTree<typeof common>;
type TranslationFile = Record<string, unknown>;

const files = import.meta.glob<TranslationFile>('./*/*.json', {
  eager: true,
  import: 'default',
});
const resources: Record<string, Record<string, TranslationFile>> = {};

for (const [path, translation] of Object.entries(files)) {
  const match = /^\.\/([^/]+)\/([^/]+)\.json$/.exec(path);
  if (!match) continue;
  const [, locale, namespace] = match;
  if (!locale || !namespace) continue;
  resources[locale] ??= {};
  resources[locale][namespace] = translation;
}

const developmentOrTest = import.meta.env.DEV || import.meta.env.MODE === 'test';

i18next.init({
  resources,
  lng: 'en-AU',
  fallbackLng: 'en-AU',
  defaultNS: 'common',
  ns: Object.keys(resources['en-AU'] ?? {}),
  interpolation: { escapeValue: false },
  saveMissing: developmentOrTest,
  missingKeyHandler: (_languages, namespace, key) => {
    if (developmentOrTest) {
      throw new Error(`Missing translation: ${namespace}:${key}`);
    }
  },
});

function updateDocumentLanguage(locale: string): void {
  if (typeof document !== 'undefined') document.documentElement.lang = locale;
}

i18next.on('languageChanged', updateDocumentLanguage);
updateDocumentLanguage(i18next.language);

export async function changeLanguage(locale: Locale): Promise<void> {
  await i18next.changeLanguage(locale);
}

export function getText(key: CommonTextKey): string {
  return i18next.t(key, { ns: 'common' });
}

export function getNamespaceText(namespace: string, key: string): string {
  return i18next.t(key, { ns: namespace });
}

export function useText(): (key: CommonTextKey) => string {
  return useNamespaceSubscription(getText);
}

export function useNamespaceText(namespace: string): (key: string) => string {
  return useNamespaceSubscription((key) => getNamespaceText(namespace, key));
}

function useNamespaceSubscription<K extends string>(read: (key: K) => string): (key: K) => string {
  useSyncExternalStore(
    (onChange) => {
      i18next.on('languageChanged', onChange);
      return () => i18next.off('languageChanged', onChange);
    },
    () => i18next.language,
    () => 'en-AU',
  );
  return read;
}
