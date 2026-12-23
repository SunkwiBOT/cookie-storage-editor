import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Tooltip } from 'radix-ui';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';
import { Toaster } from 'sonner';

import { BOTTOM_BAR_HEIGHT } from '$components/common/bottom-bar.constants';
import Button, { ButtonVariant } from '$components/common/Button';
import ConfirmDialog, { type ConfirmationType } from '$components/common/ConfirmDialog';
import ErrorText from '$components/common/ErrorText';
import useFocusKeeper from '$hooks/useFocusKeeper';
import useStorageItem from '$hooks/useStorageItem';
import {
  loadTranslator,
  TranslatorContext,
  type TranslatorType,
} from '$i18n/translator';
import { PAGE_ENGINE } from '$lib/engine/engine-relay';
import {
  interfaceStateItem,
  settingsItem,
  ThemeSetting,
} from '$lib/settings/settings';

import {
  AppContext,
  type AppContextType,
  type Surface,
} from '../app.context';
import ErrorBoundary from './ErrorBoundary';

const DARK_QUERY = '(prefers-color-scheme: dark)';
const TOAST_OFFSET = {
  bottom: `calc(${BOTTOM_BAR_HEIGHT} + 12px)`,
};

const useTheme = (theme: ThemeSetting | undefined): void => {
  useLayoutEffect(() => {
    const query = matchMedia(DARK_QUERY);

    const apply = (): void => {
      const isDark = theme === ThemeSetting.DARK || (theme !== ThemeSetting.LIGHT && query.matches);

      document.documentElement.dataset.theme = isDark ? ThemeSetting.DARK : ThemeSetting.LIGHT;
    };

    apply();
    query.addEventListener('change', apply);

    return () => {
      query.removeEventListener('change', apply);
    };
  }, [
    theme,
  ]);
};

type AppRootPropsType = {
  children: ReactNode;
  surface: Surface;
};

const AppRoot = ({
  children,
  surface,
}: AppRootPropsType) => {
  const settings = useStorageItem(settingsItem);
  const interfaceState = useStorageItem(interfaceStateItem);
  const [
    translator,
    setTranslator,
  ] = useState<TranslatorType | null>(null);
  const [
    confirmation,
    setConfirmation,
  ] = useState<ConfirmationType | null>(null);
  const [
    client,
  ] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        // ! Nothing here comes from the network: by default, the reads would wait while offline.
        networkMode: 'always',
        retry: false,
      },
    },
  }));
  const language = settings?.language;

  useTheme(settings?.theme);
  useFocusKeeper();

  useEffect(() => {
    if (language === undefined) {
      return undefined;
    }

    let isCurrent = true;

    void loadTranslator(language).then((loaded) => {
      if (isCurrent) {
        document.documentElement.lang = loaded.language;
        setTranslator(loaded);
      }
    });

    return () => {
      isCurrent = false;
    };
  }, [
    language,
  ]);

  useLayoutEffect(() => {
    if (settings) {
      document.documentElement.dataset.layout = settings.layout;
    }
  }, [
    settings,
  ]);

  const confirm = useCallback((asked: ConfirmationType) => {
    setConfirmation(asked);

    return () => {
      setConfirmation((current) => current === asked ? null : current);
    };
  }, []);

  const context = useMemo<AppContextType | null>(() => settings && interfaceState && {
    confirm,
    engine: PAGE_ENGINE,
    interfaceState,
    settings,
    surface,
  }, [
    confirm,
    interfaceState,
    settings,
    surface,
  ]);

  if (!context || !translator) {
    return null;
  }

  return (
    <QueryClientProvider client={client}>
      <TranslatorContext value={translator}>
        <Tooltip.Provider delayDuration={0} skipDelayDuration={600}>
          <AppContext value={context}>
            <ErrorBoundary
              renderFailure={(retry) => (
                <main className="grid justify-items-start gap-3.5 p-3.5">
                  <ErrorText>{translator.text('failure.unknown')}</ErrorText>
                  <Button onClick={retry} variant={ButtonVariant.OUTLINE}>{translator.text('action.retry')}</Button>
                </main>
              )}
            >
              {children}
            </ErrorBoundary>
          </AppContext>
          <ConfirmDialog
            confirmation={confirmation}
            onClose={(closed) => {
              setConfirmation((current) => current === closed ? null : current);
            }}
          />
          <Toaster
            containerAriaLabel={translator.text('toast.region')}
            mobileOffset={TOAST_OFFSET}
            offset={TOAST_OFFSET}
            position="bottom-center"
            toastOptions={{
              classNames: {
                description: 'line-clamp-8 wrap-anywhere text-muted-foreground!',
                error: '[&_[data-icon]]:text-danger-foreground',
                success: '[&_[data-icon]]:text-success-emphasis',
                toast: 'items-start! font-sans! rounded-sm! border! border-border-strong! bg-popover! text-[13px]! text-foreground! shadow-floating!',
                warning: '[&_[data-icon]]:text-warning-foreground',
              },
            }}
            visibleToasts={2}
          />
        </Tooltip.Provider>
      </TranslatorContext>
    </QueryClientProvider>
  );
};

export default AppRoot;
