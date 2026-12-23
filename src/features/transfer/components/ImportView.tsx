import { useQueryClient } from '@tanstack/react-query';
import {
  KeyRound,
  RotateCw,
  Upload,
} from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
} from 'react';

import BottomBar from '$components/common/BottomBar';
import Button, { ButtonVariant } from '$components/common/Button';
import OptionCard from '$components/common/OptionCard';
import PageContent from '$components/common/PageContent';
import PageHeading from '$components/common/PageHeading';
import { useApp } from '$features/app/app.context';
import { useAccess } from '$features/app/hooks/useSiteQueries';
import { useDirtyFlag, useLeaveGuard } from '$features/app/leave-guard.context';
import { isClosedByBrowser } from '$features/app/open-page.utils';
import { SitePage } from '$features/app/site-page.constants';
import useHandler from '$hooks/useHandler';
import useReport from '$hooks/useReport';
import { type MessageKeyType, useTranslator } from '$i18n/translator';
import { requestAccess } from '$lib/access/access';
import { logError } from '$lib/log.utils';
import { readRegistrableDomain, type SiteType } from '$lib/site/site.utils';
import type { StorageArea } from '$lib/storage/page-storage';
import type { TabTargetType } from '$lib/tab/tab';
import type { ImportReportType, ImportTargetType } from '$lib/transfer/apply-import';
import type { PendingImportType } from '$lib/transfer/pending-import';
import {
  ImportProblem,
  type ImportResultType,
  TransferFormat,
} from '$lib/transfer/transfer.types';

import useImportSource from '../hooks/useImportSource';
import ImportFields from './ImportFields';
import ImportProblems from './ImportProblems';

type ImportViewPropsType = Pick<TabTargetType, 'storeId' | 'tabId'> & {
  area: StorageArea;
  onBack: () => void;
  onTaken: () => void;
  pending: PendingImportType | null;
  site: SiteType | null;
};

type FinishedImportType = Pick<PendingImportType, 'report' | 'target'>;

const ImportView = ({
  area,
  onBack,
  onTaken,
  pending,
  site,
  storeId,
  tabId,
}: ImportViewPropsType) => {
  const {
    engine,
    surface,
  } = useApp();
  const {
    rich,
    text,
  } = useTranslator();
  const {
    run,
  } = useReport();
  const {
    leave,
  } = useLeaveGuard();
  const client = useQueryClient();
  const state = useImportSource(site);
  const [
    isHeaderWide,
    setIsHeaderWide,
  ] = useState(false);
  const [
    isPending,
    setIsPending,
  ] = useState(false);
  const [
    done,
    setDone,
  ] = useState<FinishedImportType | null>(pending);
  const {
    parsed,
    source,
  } = state;
  const isHeader = parsed?.format === TransferFormat.HEADER;
  const canImport = parsed !== null && parsed.format !== null && (site
    ? [
        parsed.cookies,
        parsed.localStorage,
        parsed.sessionStorage,
      ].some((content) => content.length > 0)
    : !isHeader && parsed.cookies.length > 0);

  useDirtyFlag(source !== '' && done === null, state.clear);

  const importInto = async (
    content: ImportResultType,
    target: ImportTargetType,
    previous: ImportReportType | null,
  ): Promise<void> => {
    setIsPending(true);

    try {
      await run('Importing', async () => {
        const {
          cookies,
          denied,
          items,
          problems,
        } = await engine.applyImport(content, target);

        setDone({
          report: {
            cookies: (previous?.cookies ?? 0) + cookies,
            denied,
            items: (previous?.items ?? 0) + items,
            problems: [
              ...content.problems,
              ...problems,
            ],
          },
          target,
        });
        await client.invalidateQueries();
      });
    } finally {
      setIsPending(false);
    }
  };

  const importDenied = ({
    report,
    target,
  }: FinishedImportType): Promise<void> => importInto({
    ...report.denied,
    format: TransferFormat.JSON,
    problems: report.problems.filter(({
      problem,
    }) => problem !== ImportProblem.NO_ACCESS),
  }, target, report);

  const access = useAccess(done?.report.denied.origins ?? []);
  const isResumed = useRef(false);

  const resume = useHandler((kept: PendingImportType) => {
    if (isResumed.current) {
      return;
    }

    isResumed.current = true;
    onTaken();

    if (kept.isFresh) {
      void run('Resuming an import', async () => {
        if (await engine.hasAccess(kept.report.denied.origins)) {
          await importDenied(kept);
        }
      });
    }
  });

  useEffect(() => {
    if (pending) {
      resume(pending);
    }
  }, [
    pending,
    resume,
  ]);

  const allow = (kept: FinishedImportType): void => {
    // ! The question comes first: the browser refuses it after anything awaited.
    const answer = requestAccess(kept.report.denied.origins);

    const keep = async (): Promise<void> => {
      await engine.keepPendingImport(kept);

      if (isClosedByBrowser(surface)) {
        window.close();
      }
    };

    const follow = async (): Promise<void> => {
      const keeping = keep();
      const isAllowed = await answer;

      await keeping;

      await engine.dropPendingImport();

      if (isAllowed) {
        await importDenied(kept);
      }
    };

    follow().catch((e: unknown) => {
      logError('Asking for access', e);
    });
  };

  if (done) {
    const {
      report,
    } = done;
    let retryLabel: MessageKeyType = access.data === true ? 'action.import' : 'access.these';

    if (isPending) {
      retryLabel = 'action.importing';
    }

    return (
      <>
        <PageHeading onBack={onBack} title={text('import.report.title')} />
        <PageContent>
          <p>
            {rich('import.report.text', {
              cookies: report.cookies,
              items: report.items,
            })}
          </p>
          {report.problems.length > 0 && <ImportProblems problems={report.problems} />}
          {report.denied.origins.length > 0 && (
            <Button
              className="justify-self-start"
              icon={access.data === true ? Upload : KeyRound}
              isPending={isPending}
              onClick={() => {
                if (access.data === true) {
                  void importDenied(done);
                } else {
                  allow(done);
                }
              }}
              variant={ButtonVariant.PRIMARY}
            >
              {text(retryLabel)}
            </Button>
          )}
        </PageContent>
        <BottomBar>
          {site && (
            <Button
              icon={RotateCw}
              onClick={() => {
                void run('Reloading the page', () => engine.reloadTab(tabId));
              }}
              variant={ButtonVariant.OUTLINE}
            >
              {text('action.reload')}
            </Button>
          )}
          <Button onClick={onBack} variant={ButtonVariant.PRIMARY}>{text('action.back')}</Button>
        </BottomBar>
      </>
    );
  }

  return (
    <>
      <PageHeading
        onBack={() => {
          leave(onBack);
        }}
        title={text('import.title')}
      />
      <PageContent>
        <ImportFields page={SitePage.IMPORT} site={site} state={state} tabId={tabId} />
        {isHeader && site && readRegistrableDomain(site.host) !== null && (
          <fieldset className="grid gap-1.5">
            <legend className="mb-1.5 text-[13px] font-medium">{text('import.headerScope')}</legend>
            <OptionCard
              isChecked={!isHeaderWide}
              name="header-scope"
              onSelect={() => {
                setIsHeaderWide(false);
              }}
              title={text('import.headerScope.host', {
                site: site.host,
              })}
            />
            <OptionCard
              isChecked={isHeaderWide}
              name="header-scope"
              onSelect={() => {
                setIsHeaderWide(true);
              }}
              title={text('import.headerScope.wide', {
                site: site.host,
              })}
            />
          </fieldset>
        )}
        <p className="text-[13px] text-muted-foreground">{text('import.hint')}</p>
      </PageContent>
      <BottomBar>
        <Button disabled={isPending} onClick={onBack} variant={ButtonVariant.OUTLINE}>{text('action.cancel')}</Button>
        <Button
          disabled={!canImport}
          isPending={isPending}
          onClick={() => {
            if (parsed) {
              void importInto(parsed, {
                area,
                isHeaderWide,
                site,
                storeId,
                tabId,
              }, null);
            }
          }}
          variant={ButtonVariant.PRIMARY}
        >
          {text(isPending ? 'action.importing' : 'action.import')}
        </Button>
      </BottomBar>
    </>
  );
};

export default ImportView;
