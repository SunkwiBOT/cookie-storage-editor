import { type RefObject, useLayoutEffect } from 'react';

const FADE_LENGTH = 24;

const setFade = (node: HTMLElement, side: 'bottom' | 'left' | 'right' | 'top', hidden: number): void => {
  node.style.setProperty(`--edge-fade-${side}`, `${String(Math.min(Math.max(hidden, 0), FADE_LENGTH))}px`);
};

// ! Firefox 140 has no scroll-driven animation, and Chromium keeps the last fade once nothing overflows.
const useEdgeFade = (area: RefObject<HTMLElement | null>, content: RefObject<HTMLElement | null>): void => {
  useLayoutEffect(() => {
    const node = area.current;

    if (!node || !content.current) {
      return undefined;
    }

    const fade = (): void => {
      node.style.setProperty('--scrollbar-width', `${String(node.offsetWidth - node.clientLeft - node.clientWidth)}px`);
      setFade(node, 'top', node.scrollTop);
      setFade(node, 'bottom', node.scrollHeight - node.clientHeight - node.scrollTop);
      setFade(node, 'left', node.scrollLeft);
      setFade(node, 'right', node.scrollWidth - node.clientWidth - node.scrollLeft);
    };

    const observer = new ResizeObserver(fade);

    observer.observe(node);
    observer.observe(content.current);
    node.addEventListener('scroll', fade, {
      passive: true,
    });

    return () => {
      observer.disconnect();
      node.removeEventListener('scroll', fade);
    };
  }, [
    area,
    content,
  ]);
};

export default useEdgeFade;
