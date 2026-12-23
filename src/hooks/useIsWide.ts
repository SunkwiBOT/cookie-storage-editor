import {
  type RefObject,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

const PANES_MIN_WIDTH = 640;

const useIsWide = <Element extends HTMLElement>(): [
  RefObject<Element | null>,
  boolean,
] => {
  const ref = useRef<Element>(null);
  const [
    isWide,
    setIsWide,
  ] = useState(false);

  useLayoutEffect(() => {
    if (!ref.current) {
      return undefined;
    }

    const observer = new ResizeObserver(([
      entry,
    ]) => {
      setIsWide((entry?.contentRect.width ?? 0) >= PANES_MIN_WIDTH);
    });

    setIsWide(ref.current.clientWidth >= PANES_MIN_WIDTH);
    observer.observe(ref.current);

    return () => {
      observer.disconnect();
    };
  }, []);

  return [
    ref,
    isWide,
  ];
};

export default useIsWide;
