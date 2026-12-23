const FETCH = /^\s*(?:await\s+)?fetch\(/u;
const COOKIE_FIELD = /"cookie":\s*(?<value>"(?:\\.|[^"\\])*")/giu;

export const isFetchCall = (text: string): boolean => FETCH.test(text);

// ! "Copy as fetch (Node.js)" writes the options of the call as JSON. The one for a page leaves the cookies out.
export const readFetchCookies = (text: string): string[] => [
  ...text.matchAll(COOKIE_FIELD),
].flatMap(({
  groups,
}) => {
  try {
    return String(JSON.parse(groups?.value ?? ''));
  } catch (e: unknown) {
    // ! An escape edited by hand.
    if (e instanceof SyntaxError) {
      return [];
    }

    throw e;
  }
});
