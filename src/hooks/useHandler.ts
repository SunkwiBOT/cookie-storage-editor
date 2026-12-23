import {
  useCallback,
  useLayoutEffect,
  useRef,
} from 'react';

// ! The function never changes and runs the latest `handler`: memoized children do not render again.
const useHandler = <Args extends unknown[]>(handler: (...args: Args) => void): (...args: Args) => void => {
  const latest = useRef(handler);

  useLayoutEffect(() => {
    latest.current = handler;
  });

  return useCallback((...args: Args) => {
    latest.current(...args);
  }, []);
};

export default useHandler;
