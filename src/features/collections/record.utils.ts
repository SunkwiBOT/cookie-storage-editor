import { MASK } from '$features/entries/value.utils';

// ! The address of a cached request often carries a token in its parameters.
export const maskAddress = (address: string): string => address.replace(/[?#].*$/su, (rest) => `${rest.charAt(0)}${MASK}`);
