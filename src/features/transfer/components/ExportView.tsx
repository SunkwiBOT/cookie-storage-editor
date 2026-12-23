import { Copy, Download } from 'lucide-react';
import { useState } from 'react';

import BottomBar from '$components/common/BottomBar';
import Button, { ButtonVariant } from '$components/common/Button';
import Checkbox from '$components/common/Checkbox';
import ErrorText from '$components/common/ErrorText';
import Notice, { NoticeTone } from '$components/common/Notice';
import OptionCard from '$components/common/OptionCard';
import PageContent from '$components/common/PageContent';
import PageHeading from '$components/common/PageHeading';
import { useApp } from '$features/app/app.context';
import { AREA_LABELS } from '$features/app/area.constants';
import useReport from '$hooks/useReport';
import { useTranslator } from '$i18n/translator';
import { interfaceStateItem } from '$lib/settings/settings';
import { isKeptBy } from '$lib/transfer/format-export.utils';
import { type ExportFormatType, TransferFormat } from '$lib/transfer/transfer.types';

import {
  buildExport,
  type DataAreaType,
  FORMAT_AREAS,
  type ReadDataType,
  saveFile,
} from '../export.utils';

type ExportViewPropsType = {
  areas: readonly DataAreaType[];
  data: ReadDataType;
  formats: readonly ExportFormatType[];
  found?: ReadDataType;
  hasFailed?: Readonly<Record<DataAreaType, boolean>>;
  initialAreas: readonly DataAreaType[];
  isDenied: boolean;
  // ! `null` for the cookies of all sites.
  name: string | null;
  onBack: () => void;
  origin: string;
};

const ExportView = ({
  areas,
  data: all,
  formats,
  found,
  hasFailed,
  initialAreas,
  isDenied,
  name,
  onBack,
  origin,
}: ExportViewPropsType) => {
  const {
    interfaceState,
  } = useApp();
  const {
    formatList,
    formatNumber,
    rich,
    text,
  } = useTranslator();
  const {
    copy,
    done,
  } = useReport();
  const [
    chosen,
    setChosen,
  ] = useState<readonly DataAreaType[]>(initialAreas);
  const [
    format,
    setFormat,
  ] = useState(formats.includes(interfaceState.exportFormat) ? interfaceState.exportFormat : TransferFormat.JSON);
  const [
    isFoundOnly,
    setIsFoundOnly,
  ] = useState(true);
  const kept = FORMAT_AREAS[format];
  const readable = chosen.filter((area) => all[area] !== undefined);
  const exported = readable.filter((area) => kept.includes(area));
  const countIn = (read: ReadDataType): number => exported.reduce((sum, area) => sum + (read[area]?.length ?? 0), 0);
  const foundCount = found ? countIn(found) : 0;
  const data = found && foundCount > 0 && isFoundOnly ? found : all;
  const list = (named: readonly DataAreaType[]): string =>
    formatList(named.map((area) => text(AREA_LABELS[area])));
  const leftOut = readable.filter((area) => !kept.includes(area));
  const isWithoutCookies = isDenied && areas.includes('cookies');
  const unread = areas.filter((area) => all[area] === undefined && hasFailed?.[area]);
  const host = URL.parse(origin)?.hostname ?? null;
  const leftOutCookies = exported.includes('cookies') ? (data.cookies ?? []).filter((cookie) => !isKeptBy(format, cookie, host)).length : 0;
  const isEmpty = countIn(data) === leftOutCookies;
  const isJson = format === TransferFormat.JSON || format === TransferFormat.STORAGE_STATE;
  const content = exported.length === 1 ? exported[0] : 'site';
  const file = `${name === null ? '' : `${name}-`}${content ?? ''}.${isJson ? 'json' : 'txt'}`;

  const chooseFormat = (next: ExportFormatType): void => {
    setFormat(next);
    void interfaceStateItem.setValue({
      ...interfaceState,
      exportFormat: next,
    });
  };

  return (
    <>
      <PageHeading onBack={onBack} title={text('export.title')} />
      <PageContent>
        <Notice tone={NoticeTone.WARNING}>{text('export.warning')}</Notice>
        {foundCount > 0 && (
          <label className="flex items-center gap-2 text-[13px]">
            <Checkbox
              checked={isFoundOnly}
              onChange={({
                target,
              }) => {
                setIsFoundOnly(target.checked);
              }}
            />
            {text('export.results', {
              count: foundCount,
            })}
          </label>
        )}
        {areas.length > 1 && (
          <fieldset className="grid gap-1.5">
            <legend className="mb-1.5 text-[13px] font-medium">{text('export.content')}</legend>
            <div className="flex flex-wrap gap-x-4.5 gap-y-2.5">
              {areas.map((area) => (
                <label className="flex items-center gap-2 text-[13px]" key={area}>
                  <Checkbox
                    checked={readable.includes(area)}
                    disabled={all[area] === undefined}
                    onChange={({
                      target,
                    }) => {
                      setChosen(target.checked
                        ? [
                            ...chosen,
                            area,
                          ]
                        : chosen.filter((other) => other !== area));
                    }}
                  />
                  <span>
                    {text(AREA_LABELS[area])}
                    {data[area] && (
                      <>
                        {' '}
                        <b>{formatNumber(data[area].length)}</b>
                      </>
                    )}
                  </span>
                </label>
              ))}
            </div>
            {isWithoutCookies && <Notice tone={NoticeTone.INFO}>{text('export.noAccess')}</Notice>}
            {unread.length > 0 && (
              <Notice tone={NoticeTone.INFO}>
                {text('export.unread', {
                  areas: list(unread),
                })}
              </Notice>
            )}
          </fieldset>
        )}
        <fieldset className="grid gap-1.5">
          <legend className="mb-1.5 text-[13px] font-medium">{text('export.format')}</legend>
          {formats.map((option) => (
            <OptionCard
              isChecked={format === option}
              key={option}
              name="export-format"
              onSelect={() => {
                chooseFormat(option);
              }}
              text={text(`export.format.${option}.text`)}
              title={text(`export.format.${option}`)}
            />
          ))}
        </fieldset>
        {leftOutCookies > 0 && (
          <Notice tone={NoticeTone.INFO}>
            {rich('export.partitioned', {
              count: leftOutCookies,
            })}
          </Notice>
        )}
        {exported.length === 0 && <ErrorText>{text('export.noContent')}</ErrorText>}
        {exported.length > 0 && isEmpty && <Notice tone={NoticeTone.INFO}>{text('export.empty')}</Notice>}
        {exported.length > 0 && leftOut.length > 0 && (
          <Notice tone={NoticeTone.INFO}>
            {text('export.leftOut', {
              areas: list(leftOut),
            })}
          </Notice>
        )}
      </PageContent>
      <BottomBar>
        <Button
          disabled={isEmpty}
          icon={Download}
          onClick={() => {
            saveFile(file, buildExport(data, exported, format, origin), isJson ? 'application/json' : 'text/plain');
            done('toast.exportSaved.title', rich('toast.exportSaved.text', {
              file,
            }));
          }}
          variant={ButtonVariant.OUTLINE}
        >
          {text('action.saveFile')}
        </Button>
        <Button
          data-copies={true}
          disabled={isEmpty}
          icon={Copy}
          onClick={() => {
            void copy(buildExport(data, exported, format, origin), 'toast.exported.title', text('toast.exported.text'));
          }}
          variant={ButtonVariant.PRIMARY}
        >
          {text('action.copy')}
        </Button>
      </BottomBar>
    </>
  );
};

export default ExportView;
