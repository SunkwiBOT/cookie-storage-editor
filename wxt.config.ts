import {
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { resolve } from 'node:path';

import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';

import { collectThirdPartyLicenses } from './build-plugins/third-party-licenses';
import packageManifest from './package.json' with { type: 'json' };
import { BASE_LOCALE, type LocaleType } from './src/i18n/locales.constants';

const SRC_DIR = resolve(import.meta.dirname, 'src');
const LOCALES_DIR = resolve(SRC_DIR, 'i18n/locales');
const FIREFOX_MIN_VERSION = '140.0';
const CHROME_MIN_VERSION = '133';
const DESCRIPTION_MAX_LENGTH = 132;
const NAME = 'Cookie & Storage Editor';
const LICENSE_FILE = 'LICENSE';
const thirdPartyLicenses = collectThirdPartyLicenses();

const BASE_STORE_LOCALE = 'en';
// ! The browsers and the stores name some languages otherwise. Chrome's Norwegian is `nb`, its store's is `no`.
const STORE_LOCALES: Partial<Record<LocaleType, string[]>> = {
  [BASE_LOCALE]: [
    BASE_STORE_LOCALE,
  ],
  'es-ES': [
    'es',
  ],
  'no': [
    'nb',
    'no',
  ],
  'pt-BR': [
    'pt_BR',
    'pt_PT',
  ],
  'sv-SE': [
    'sv',
  ],
};

const toStoreLocales = (locale: string): string[] =>
  new Map(Object.entries(STORE_LOCALES)).get(locale) ?? [
    locale.replace('-', '_'),
  ];

const buildStoreMessages = (file: string): string => {
  const messages = JSON.parse(readFileSync(resolve(LOCALES_DIR, file), 'utf8')) as Record<string, string>;
  const message = messages['store.description'];

  if (message === undefined || message.length > DESCRIPTION_MAX_LENGTH) {
    throw new Error(`${file}: the stores refuse a description that is missing or over ${String(DESCRIPTION_MAX_LENGTH)} characters.`);
  }

  return JSON.stringify({
    extensionDescription: {
      message,
    },
  });
};

export default defineConfig({
  alias: {
    $components: resolve(SRC_DIR, 'components'),
    $features: resolve(SRC_DIR, 'features'),
    $hooks: resolve(SRC_DIR, 'hooks'),
    $i18n: resolve(SRC_DIR, 'i18n'),
    $lib: resolve(SRC_DIR, 'lib'),
    $styles: resolve(SRC_DIR, 'styles'),
  },
  hooks: {
    'build:done': ({
      config: {
        outDir,
      },
    }) => {
      writeFileSync(resolve(outDir, 'THIRD-PARTY-LICENSES.txt'), thirdPartyLicenses.build());
    },
    'build:publicAssets': (_, assets) => {
      assets.push({
        absoluteSrc: resolve(import.meta.dirname, LICENSE_FILE),
        relativeDest: LICENSE_FILE,
      });

      for (const file of readdirSync(LOCALES_DIR)) {
        const contents = buildStoreMessages(file);

        assets.push(...toStoreLocales(file.replace('.json', '')).map((locale) => ({
          contents,
          relativeDest: `_locales/${locale}/messages.json`,
        })));
      }
    },
  },
  imports: false,
  manifest: ({
    browser,
    command,
  }) => ({
    action: {
      default_title: NAME,
    },
    default_locale: BASE_STORE_LOCALE,
    description: '__MSG_extensionDescription__',
    homepage_url: packageManifest.repository.url,
    name: NAME,
    optional_host_permissions: [
      '*://*/*',
    ],
    permissions: [
      'activeTab',
      'alarms',
      'cookies',
      'scripting',
      'storage',
      'unlimitedStorage',
    ],
    ...command === 'build' && {
      content_security_policy: {
        extension_pages: 'default-src \'self\'; base-uri \'none\'; connect-src \'none\'; form-action \'none\'; img-src \'self\' data:; object-src \'none\'; style-src \'self\' \'unsafe-inline\'',
      },
    },
    ...browser === 'firefox'
      ? {
          browser_specific_settings: {
            gecko: {
              data_collection_permissions: {
                required: [
                  'none',
                ],
              },
              id: 'cookie-storage-editor@sunkwi.com',
              strict_min_version: FIREFOX_MIN_VERSION,
            },
          },
        }
      : {
          minimum_chrome_version: CHROME_MIN_VERSION,
        },
  }),
  modules: [
    '@wxt-dev/module-react',
  ],
  srcDir: 'src',
  vite: () => ({
    plugins: [
      // ! First: Tailwind replaces the imports it reads.
      thirdPartyLicenses.plugin(),
      tailwindcss(),
    ],
  }),
  zip: {
    includeSources: [
      LICENSE_FILE,
      'PRIVACY.md',
      'README.md',
      'build-plugins/**',
      'bun.lock',
      'package.json',
      'public/**',
      'src/**',
      'tsconfig.json',
      'wxt.config.ts',
    ],
  },
});
