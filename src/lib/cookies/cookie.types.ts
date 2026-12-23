export enum CookieSameSite {
  LAX = 'lax',
  NONE = 'no_restriction',
  STRICT = 'strict',
  UNSPECIFIED = 'unspecified',
}

export type CookiePartitionKeyType = {
  hasCrossSiteAncestor?: boolean;
  topLevelSite?: string;
};

export type CookieType = {
  // ! Starts with a dot when `hostOnly` is false.
  domain: string;
  // ! In seconds; absent for a session cookie.
  expirationDate?: number;
  // ! Firefox with first-party isolation only.
  firstPartyDomain?: string;
  hostOnly: boolean;
  httpOnly: boolean;
  name: string;
  partitionKey?: CookiePartitionKeyType;
  path: string;
  sameSite: CookieSameSite;
  secure: boolean;
  value: string;
};
