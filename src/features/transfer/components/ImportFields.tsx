import {
  FileText,
  Upload,
  X,
} from 'lucide-react';
import { type ReactNode, useRef } from 'react';

import Button, { ButtonVariant } from '$components/common/Button';
import Checkbox from '$components/common/Checkbox';
import CutText from '$components/common/CutText';
import ErrorText from '$components/common/ErrorText';
import Field, { TEXT_AREA_CLASS_NAME } from '$components/common/Field';
import IconButton, { IconButtonTone } from '$components/common/IconButton';
import Notice, { NoticeTone } from '$components/common/Notice';
import SelectField from '$components/common/SelectField';
import { useApp } from '$features/app/app.context';
import { isClosedByBrowser, openPage } from '$features/app/open-page.utils';
import type { SitePage } from '$features/app/site-page.constants';
import useReport from '$hooks/useReport';
import { useTranslator } from '$i18n/translator';
import type { SiteType } from '$lib/site/site.utils';
import { TransferFormat } from '$lib/transfer/transfer.types';

import type { ImportSourceStateType } from '../hooks/useImportSource';
import ImportProblems from './ImportProblems';

const MAX_NAMED_HOSTS = 50;

type ImportFieldsPropsType = {
  page: SitePage;
  site: SiteType | null;
  state: ImportSourceStateType;
  tabId: number;
};

const ImportFields = ({
  page,
  site,
  state: {
    clear,
    fileName,
    foreignHosts,
    isMoving,
    parsed,
    readFile,
    setIsMoving,
    setSource,
    setSourceId,
    source,
    sourceId,
    sources,
  },
  tabId,
}: ImportFieldsPropsType) => {
  const {
    surface,
  } = useApp();
  const {
    formatList,
    rich,
    text,
  } = useTranslator();
  const {
    run,
  } = useReport();
  const file = useRef<HTMLInputElement>(null);
  const items = [
    ...parsed?.localStorage ?? [],
    ...parsed?.sessionStorage ?? [],
  ].reduce((sum, {
    items: found,
  }) => sum + found.length, 0);

  const openFile = (): void => {
    if (isClosedByBrowser(surface)) {
      openPage(tabId, page);
      window.close();
    } else {
      file.current?.click();
    }
  };

  let summary: ReactNode = null;

  if (parsed?.format === null) {
    summary = parsed.problems.map(({
      problem,
    }) => <ErrorText key={problem}>{text(`problem.${problem}`)}</ErrorText>);
  } else if (parsed) {
    summary = (
      <>
        <p className="text-[13px]">
          {rich('import.found', {
            cookies: parsed.cookies.length,
            items,
          })}
        </p>
        {!site && parsed.format === TransferFormat.HEADER && <ErrorText>{text('import.headerNoSite')}</ErrorText>}
        {!site && items > 0 && <Notice tone={NoticeTone.INFO}>{text('import.cookiesOnly')}</Notice>}
        {parsed.problems.length > 0 && <ImportProblems problems={parsed.problems} />}
      </>
    );
  }

  return (
    <>
      <Notice tone={NoticeTone.WARNING}>{text('import.warning')}</Notice>
      {fileName === null
        ? (
            <div className="grid gap-1.5">
              <label className="text-[13px] font-medium" htmlFor="import-source">{text('import.label')}</label>
              <textarea
                autoComplete="off"
                autoFocus={true}
                className={`${TEXT_AREA_CLASS_NAME} min-h-40`}
                id="import-source"
                onChange={({
                  target,
                }) => {
                  setSource(target.value);
                }}
                placeholder={text(site ? 'import.placeholder' : 'import.placeholder.cookies')}
                rows={8}
                spellCheck={false}
                value={source}
              />
            </div>
          )
        : (
            <div className="grid grid-cols-[minmax(0,1fr)] gap-1.5">
              <p className="text-[13px] font-medium">{text('import.label')}</p>
              <div className="flex items-center gap-2 rounded-sm border border-border-strong py-1 pr-1 pl-2.5 text-[13px]">
                <FileText aria-hidden={true} className="size-4 shrink-0 text-muted-foreground" />
                <b className="min-w-0 flex-1"><CutText>{fileName}</CutText></b>
                <IconButton
                  icon={X}
                  label={text('action.remove')}
                  onClick={clear}
                  target={fileName}
                  tone={IconButtonTone.NEUTRAL}
                />
              </div>
            </div>
          )}
      <input
        accept=".har,.json,.txt,application/json,text/plain"
        aria-hidden={true}
        className="hidden"
        onChange={({
          target,
        }) => {
          const [
            chosen,
          ] = target.files ?? [];

          if (chosen) {
            // ! Otherwise, choosing the same file again fires no `change`.
            target.value = '';
            void run('Reading a file', () => readFile(chosen));
          }
        }}
        ref={file}
        tabIndex={-1}
        type="file"
      />
      <Button className="justify-self-start" icon={Upload} onClick={openFile} variant={ButtonVariant.OUTLINE}>
        {text('import.file')}
      </Button>
      {site && sources.length > 0 && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-2.5">
          <label className="grid grid-cols-[1rem_1fr] gap-x-2 text-[13px]">
            <span className="mt-0.5 grid">
              <Checkbox
                checked={isMoving}
                onChange={({
                  target,
                }) => {
                  setIsMoving(target.checked);
                }}
              />
            </span>
            <span className="wrap-anywhere">
              {text('import.move', {
                site: site.host,
              })}
            </span>
            <span className="col-start-2 text-xs text-muted-foreground">{text('import.move.text')}</span>
          </label>
          {isMoving && sourceId !== undefined && sources.length > 1 && (
            <Field error={null} id="import-move-source" label={text('import.move.source')}>
              <SelectField
                id="import-move-source"
                onChange={setSourceId}
                options={sources.map(({
                  id,
                }) => ({
                  label: id,
                  value: id,
                }))}
                value={sourceId}
              />
            </Field>
          )}
        </div>
      )}
      {summary}
      {foreignHosts.length > 0 && (
        <Notice tone={NoticeTone.WARNING}>
          {rich('import.otherSites', {
            sites: formatList(foreignHosts.slice(0, MAX_NAMED_HOSTS)),
          })}
          {foreignHosts.length > MAX_NAMED_HOSTS && (
            <>
              {' '}
              {rich('import.problems.more', {
                count: foreignHosts.length - MAX_NAMED_HOSTS,
              })}
            </>
          )}
        </Notice>
      )}
    </>
  );
};

export default ImportFields;
