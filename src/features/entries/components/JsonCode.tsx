import type { AriaAttributes, ReactNode } from 'react';

import ScrollArea from '$components/common/ScrollArea';

import { MAX_DECODED_LENGTH } from '../value.utils';

enum JsonPart {
  BOOLEAN = 'text-code-boolean',
  KEY = 'text-code-key',
  NUMBER = 'text-code-number',
  STRING = 'text-code-string',
}

const TOKENS = /("(?:[^"\\]|\\.)*")(\s*:)?|\b(?:true|false|null)\b|-?\b\d+(?:\.\d+)?(?:e[+-]?\d+)?\b/giu;

const partOf = (token: string, colon: string | undefined): JsonPart => {
  if (token.startsWith('"')) {
    return colon === undefined ? JsonPart.STRING : JsonPart.KEY;
  }

  return /^[tfn]/iu.test(token) ? JsonPart.BOOLEAN : JsonPart.NUMBER;
};

const colorize = (source: string): ReactNode[] => {
  const nodes: ReactNode[] = [];
  let end = 0;

  for (const match of source.matchAll(TOKENS)) {
    const [
      whole,
      quoted,
      colon,
    ] = match;
    const token = quoted ?? whole;

    nodes.push(
      source.slice(end, match.index),
      <span className={partOf(token, colon)} key={match.index}>{token}</span>,
    );
    end = match.index + token.length;
  }

  return [
    ...nodes,
    source.slice(end),
  ];
};

type JsonCodePropsType = {
  id?: string;
  label: Pick<AriaAttributes, 'aria-label' | 'aria-labelledby'>;
  source: string;
};

const JsonCode = ({
  id,
  label,
  source,
}: JsonCodePropsType) => (
  <ScrollArea className="max-h-55 rounded-sm border border-border-strong bg-field" id={id} region={label}>
    <pre className="px-3 py-2.5 font-mono text-[12.5px]/4.75 wrap-anywhere whitespace-pre-wrap">
      {source.length > MAX_DECODED_LENGTH ? source : colorize(source)}
    </pre>
  </ScrollArea>
);

export default JsonCode;
