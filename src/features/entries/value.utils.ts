// ! Beyond this, laying out and coloring a value on every keystroke would freeze the window.
export const MAX_DECODED_LENGTH = 200_000;
// ! Deep nesting multiplies the indentation: a few kilobytes of brackets would give gigabytes of spaces.
const MAX_INDENTED_LENGTH = 1_000_000;

export const MASK = '•'.repeat(16);

const INDENTATION = '  ';
const JSON_TOKENS = /"(?:[^"\\]|\\.)*"|[[\]{},:]|[^\s"[\]{},:]+/gu;

const isJson = (text: string): boolean => {
  if (!/^\s*[[{]/u.test(text)) {
    return false;
  }

  try {
    JSON.parse(text);

    return true;
  } catch (e: unknown) {
    // ! Firefox throws an `InternalError` on too deep a nesting.
    if (e instanceof Error) {
      return false;
    }

    throw e;
  }
};

// ! Token by token: parsing would round the large numbers and drop the repeated keys.
const compactJson = (text: string): string | null =>
  isJson(text) ? (text.match(JSON_TOKENS) ?? []).join('') : null;

export const indentJson = (text: string): string | null => {
  if (text.length > MAX_DECODED_LENGTH || !isJson(text)) {
    return null;
  }

  const parts: string[] = [];
  let depth = 0;
  let length = 0;
  let previous = '';

  const add = (part: string): void => {
    parts.push(part);
    length += part.length;
  };

  for (const token of text.match(JSON_TOKENS) ?? []) {
    const isClosing = token === ']' || token === '}';
    const isAfterOpening = previous === '[' || previous === '{';

    if (isClosing) {
      depth -= 1;
    }

    if (previous === ',' || isAfterOpening !== isClosing) {
      add(`\n${INDENTATION.repeat(depth)}`);
    }

    add(token === ':' ? ': ' : token);

    if (token === '[' || token === '{') {
      depth += 1;
    }

    if (length > MAX_INDENTED_LENGTH) {
      return null;
    }

    previous = token;
  }

  return parts.join('');
};

export type ValueDraftType = {
  // ! As typed, while it has an error or another layout than the one of `indentJson`.
  json: string | null;
  value: string;
};

export const toValueDraft = (value: string): ValueDraftType => ({
  json: null,
  value,
});

// ! `saved` may be laid out in its own way: it stays as it is until its content changes.
export const readJsonDraft = (typed: string, saved: string): ValueDraftType => {
  const compact = compactJson(typed);

  return {
    json: indentJson(typed) === typed ? null : typed,
    value: compact !== null && compact === compactJson(saved) ? saved : compact ?? typed,
  };
};

export const hasJsonError = ({
  json,
}: ValueDraftType): boolean => json !== null && !isJson(json);

type TokenType = {
  expiresAt: number | null;
  parts: string[];
};

const decodePart = (part: string): string | null => {
  try {
    const bytes = Uint8Array.from(atob(part.replaceAll('-', '+').replaceAll('_', '/')), (char) => char.codePointAt(0) ?? 0);
    const text = new TextDecoder().decode(bytes);

    return isJson(text) ? text : null;
  } catch (e: unknown) {
    // ! `atob` throws on text that only looks like a token.
    if (e instanceof DOMException) {
      return null;
    }

    throw e;
  }
};

const readExpiry = (payload: string): number | null => {
  const content: unknown = JSON.parse(payload);

  if (typeof content !== 'object' || content === null || !('exp' in content) || typeof content.exp !== 'number') {
    return null;
  }

  const time = new Date(content.exp * 1000).getTime();

  return Number.isNaN(time) ? null : time;
};

const TOKEN_PATTERN = /^[\w-]+\.[\w-]+\.[\w-]*$/u;

// ! The signature is not checked.
export const parseToken = (value: string): TokenType | null => {
  if (value.length > MAX_DECODED_LENGTH || !TOKEN_PATTERN.test(value)) {
    return null;
  }

  const [
    header,
    payload,
  ] = value.split('.').slice(0, 2).map((part) => decodePart(part));

  return header && payload
    ? {
        expiresAt: readExpiry(payload),
        parts: [
          header,
          payload,
        ],
      }
    : null;
};
