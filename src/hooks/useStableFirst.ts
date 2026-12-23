import { useState } from 'react';

// ! The first item, then the same one while it exists: another item sorted before it must not take its place.
const useStableFirst = <Item>(items: Item[], identify: (item: Item) => string): Item | undefined => {
  const [
    keptId,
    setKeptId,
  ] = useState<string | null>(null);
  const first = items.find((item) => identify(item) === keptId) ?? items[0];
  const id = first === undefined ? null : identify(first);

  if (id !== keptId) {
    setKeptId(id);
  }

  return first;
};

export default useStableFirst;
