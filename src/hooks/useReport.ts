import type { ReactNode } from 'react';
import { toast } from 'sonner';

import { type MessageKeyType, useTranslator } from '$i18n/translator';
import { CookieError } from '$lib/cookies/cookies';
import { logError } from '$lib/log.utils';
import { PageError } from '$lib/page/run-in-page';

type ReportType = {
  copy: (value: string, title: MessageKeyType, description: ReactNode) => Promise<void>;
  done: (title: MessageKeyType, description: ReactNode) => void;
  run: (name: string, action: () => Promise<unknown>) => Promise<boolean>;
  // ! Done, but not all of it: a success would be read as everything.
  warn: (title: MessageKeyType, description: ReactNode) => void;
};

// ! It says what is left to do: the time to read a few sentences, more than the default.
const WARNING_DURATION_MS = 12_000;

const useReport = (): ReportType => {
  const {
    text,
  } = useTranslator();

  const done = (title: MessageKeyType, description: ReactNode): void => {
    toast.success(text(title), {
      description,
    });
  };

  return {
    copy: async (value, title, description) => {
      try {
        await navigator.clipboard.writeText(value);
        done(title, description);
      } catch (e: unknown) {
        logError('Copying', e);
        toast.error(text('toast.copyFailed.title'), {
          description: text('toast.copyFailed.text'),
        });
      }
    },
    done,
    run: async (name, action) => {
      try {
        await action();

        return true;
      } catch (e: unknown) {
        logError(name, e);
        toast.error(text('toast.failed.title'), {
          description: text(readFailure(e)),
        });

        return false;
      }
    },
    warn: (title, description) => {
      toast.warning(text(title), {
        description,
        duration: WARNING_DURATION_MS,
      });
    },
  };
};

export const readFailure = (e: unknown): MessageKeyType =>
  e instanceof CookieError || e instanceof PageError ? `failure.${e.failure}` : 'failure.unknown';

export default useReport;
