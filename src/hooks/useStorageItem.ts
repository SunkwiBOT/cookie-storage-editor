import { useEffect, useState } from 'react';
import type { WxtStorageItem } from 'wxt/utils/storage';

const useStorageItem = <Value>(item: WxtStorageItem<Value, Record<string, unknown>>): Value | null => {
  const [
    value,
    setValue,
  ] = useState<Value | null>(null);

  useEffect(() => {
    let isCurrent = true;
    const stopWatching = item.watch((next) => {
      isCurrent = false;
      setValue(next);
    });

    void item.getValue().then((read) => {
      if (isCurrent) {
        setValue(read);
      }
    });

    return () => {
      isCurrent = false;
      stopWatching();
    };
  }, [
    item,
  ]);

  return value;
};

export default useStorageItem;
