import {
  existsSync,
  readdirSync,
  readFileSync,
} from 'node:fs';
import { dirname, resolve } from 'node:path';

import type { Plugin } from 'vite';

const PACKAGES_FOLDER = '/node_modules/';
const LICENSE_FILE = /^(?:licen[cs]e|copying)(?:[.-].*)?$/i;
const STYLE_SHEET = /\.css(?:\?|$)/;
const STYLE_IMPORT = /@import\s+['"]([^'".][^'"]*)['"]/g;
const ROOT = resolve(import.meta.dirname, '..');
// ! Published without its license file; another package of the same project has it.
const LICENSE_HOLDERS: ReadonlyMap<string, string> = new Map([
  [
    'wxt',
    '@wxt-dev/storage',
  ],
]);
// ! Data a package embeds under another license than its own, which its license file does not name.
const EMBEDDED_NOTICES: ReadonlyMap<string, string> = new Map([
  [
    'tldts',
    'Contains the Public Suffix List (https://publicsuffix.org/list/public_suffix_list.dat), subject to the terms of the Mozilla Public License, v. 2.0 (https://mozilla.org/MPL/2.0/).',
  ],
]);
const SEPARATOR = '='.repeat(80);

type ManifestType = {
  license?: string;
  name?: string;
  version?: string;
};

const findPackage = (file: string): string | null => {
  let folder = dirname(file);

  while (folder.includes(PACKAGES_FOLDER)) {
    const manifest = resolve(folder, 'package.json');

    // ! A nested package.json without a version only says how to read the files of its folder.
    if (existsSync(manifest) && (JSON.parse(readFileSync(manifest, 'utf8')) as ManifestType).version !== undefined) {
      return folder;
    }

    folder = dirname(folder);
  }

  return null;
};

const describePackage = (folder: string): string => {
  const {
    license,
    name,
    version,
  } = JSON.parse(readFileSync(resolve(folder, 'package.json'), 'utf8')) as ManifestType;
  const notice = EMBEDDED_NOTICES.get(name ?? '');
  const holder = LICENSE_HOLDERS.get(name ?? '');
  const licenseFolder = holder === undefined ? folder : resolve(ROOT, 'node_modules', holder);
  const texts = readdirSync(licenseFolder)
    .filter((file) => LICENSE_FILE.test(file))
    .map((file) => readFileSync(resolve(licenseFolder, file), 'utf8').trim());

  if (license === undefined || texts.length === 0) {
    throw new Error(`${String(name)}: the package comes without its license.`);
  }

  return [
    `${String(name)} ${String(version)} (${license})`,
    ...texts,
    ...notice === undefined
      ? []
      : [
          notice,
        ],
  ].join('\n\n');
};

type ThirdPartyLicensesType = {
  build: () => string;
  plugin: () => Plugin;
};

// ! Collects the packages whose code, styles or fonts really are in the build, over all its steps.
export const collectThirdPartyLicenses = (): ThirdPartyLicensesType => {
  const folders = new Set<string>();

  const add = (file: string): void => {
    const path = file.replace(/^\0/, '').replace(/\?.*$/, '');
    const folder = path.includes(PACKAGES_FOLDER) ? findPackage(path) : null;

    if (folder !== null) {
      folders.add(folder);
    }
  };

  return {
    build: () => `${[
      ...folders,
    ].map(describePackage).toSorted().join(`\n\n${SEPARATOR}\n\n`)}\n`,
    plugin: () => ({
      enforce: 'pre',
      generateBundle(_, bundle) {
        for (const output of Object.values(bundle)) {
          if (output.type === 'chunk') {
            for (const [
              file,
              {
                renderedLength,
              },
            ] of Object.entries(output.modules)) {
              if (renderedLength > 0) {
                add(file);
              }
            }
          } else {
            for (const file of output.originalFileNames) {
              add(resolve(file));
            }
          }
        }
      },
      name: 'third-party-licenses',
      // ! A style sheet imported by another is not a module of the bundle.
      transform(code, id) {
        if (STYLE_SHEET.test(id)) {
          for (const [
            ,
            imported = '',
          ] of code.matchAll(STYLE_IMPORT)) {
            add(resolve(ROOT, 'node_modules', imported, 'index.css'));
          }
        }
      },
    }),
  };
};
