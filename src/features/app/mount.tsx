import '$styles/globals.css';

import { type ReactNode, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { browser } from 'wxt/browser';

import type { Surface } from './app.context';
import AppRoot from './components/AppRoot';

export const mountPage = (surface: Surface, page: ReactNode): void => {
  const root = document.querySelector('#root');

  if (!root) {
    throw new Error('The page has no #root element.');
  }

  document.documentElement.dataset.surface = surface;
  document.title = browser.runtime.getManifest().name;

  createRoot(root).render(
    <StrictMode>
      <AppRoot surface={surface}>{page}</AppRoot>
    </StrictMode>,
  );
};
