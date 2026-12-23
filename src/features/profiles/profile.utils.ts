import type { ProfileType } from '$lib/profiles/profiles';

export const toProfileHost = ({
  origin,
}: ProfileType): string => new URL(origin).host;
