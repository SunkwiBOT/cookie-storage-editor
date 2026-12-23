import { useLayoutEffect, useState } from 'react';

// ! With its error, once drawn: focusing the control alone leaves the message out of sight.
const useFieldReveal = (): (id: string) => void => {
  const [
    wanted,
    setWanted,
  ] = useState<{
    id: string;
  } | null>(null);

  useLayoutEffect(() => {
    if (!wanted) {
      return;
    }

    const control = document.querySelector<HTMLElement>(`#${wanted.id}`);

    control?.focus({
      preventScroll: true,
    });
    control?.closest('[data-field]')?.scrollIntoView({
      block: 'nearest',
    });
  }, [
    wanted,
  ]);

  return (id) => {
    setWanted({
      id,
    });
  };
};

export default useFieldReveal;
