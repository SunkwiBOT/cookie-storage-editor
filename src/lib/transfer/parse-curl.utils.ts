const CURL = /^\s*curl(?:\.exe)?\s/iu;
const COOKIE_ARGUMENT = /^cookie:(?<value>.*)$/isu;
const HEADER_OPTIONS: ReadonlySet<string> = new Set([
  '--header',
  '-H',
]);
const COOKIE_OPTIONS: ReadonlySet<string> = new Set([
  '--cookie',
  '-b',
]);

export const isCurlCommand = (text: string): boolean => CURL.test(text);

const ESCAPES: ReadonlyMap<string, string> = new Map([
  [
    'n',
    '\n',
  ],
  [
    'r',
    '\r',
  ],
  [
    't',
    '\t',
  ],
]);

// ! Chrome writes `$'…'` as soon as a value holds `!` or a quote.
const readEscapes = (text: string): string =>
  text.replace(/\\(?:u(?<unicode>[\da-f]{4})|x(?<byte>[\da-f]{2})|(?<sign>.))/gisu, (
    _,
    unicode: string | undefined,
    byte: string | undefined,
    sign: string | undefined,
  ) => {
    const code = unicode ?? byte;

    return code === undefined ? ESCAPES.get(sign ?? '') ?? sign ?? '' : String.fromCharCode(Number.parseInt(code, 16));
  });

const PART = /\$'(?<escaped>(?:\\.|[^'\\])*)'|'(?<plain>[^']*)'|"(?<quoted>(?:\\.|[^"\\])*)"|\\(?<sign>\r?\n|.)|(?<space>\s+)|(?<bare>[^\s'"\\$]+|.)/gsu;

const readArguments = (command: string): string[] => {
  const found = [
    '',
  ];

  // ! The Windows command line escapes with `^`, line breaks included.
  const text = command.includes('^"') ? command.replace(/\^(?:\r?\n)+/gu, ' ').replace(/\^(?<sign>.)/gu, '$<sign>') : command;

  for (const {
    groups = {},
  } of text.matchAll(PART)) {
    const {
      bare,
      escaped,
      plain,
      quoted,
      sign,
      space,
    } = groups;

    if (space !== undefined) {
      found.push('');
    } else if (sign === undefined || !/^\r?\n$/u.test(sign)) {
      const read = escaped === undefined ? quoted?.replace(/\\(?<kept>["$\\`])/gu, '$<kept>') : readEscapes(escaped);

      found.push(`${found.pop() ?? ''}${read ?? plain ?? sign ?? bare ?? ''}`);
    }
  }

  return found;
};

const ATTACHED = /^(?<option>-[Hb])(?<value>.+)$/su;

export const readCurlCookies = (command: string): string[] => {
  // ! curl also takes the value of a short option written against it.
  const options = readArguments(command).flatMap((argument) => ATTACHED.exec(argument)?.slice(1) ?? argument);

  return options.flatMap((value, index) => {
    const option = options[index - 1] ?? '';

    if (HEADER_OPTIONS.has(option)) {
      return COOKIE_ARGUMENT.exec(value)?.groups?.value ?? [];
    }

    // ! Without `=`, it names a file of cookies.
    return COOKIE_OPTIONS.has(option) && value.includes('=') ? value : [];
  });
};
