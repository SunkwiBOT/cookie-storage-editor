import { Inbox, Trash } from 'lucide-react';
import { useState } from 'react';

import Button, { ButtonVariant } from '$components/common/Button';
import CutText from '$components/common/CutText';
import EmptyState from '$components/common/EmptyState';
import ErrorText from '$components/common/ErrorText';
import IconButton, { IconButtonTone } from '$components/common/IconButton';
import { ROW_HEIGHT } from '$components/common/row.constants';
import { useApp } from '$features/app/app.context';
import { useRecord, useRecords } from '$features/app/hooks/useSiteQueries';
import JsonCode from '$features/entries/components/JsonCode';
import { indentJson, MASK } from '$features/entries/value.utils';
import { readFailure } from '$hooks/useReport';
import { useTranslator } from '$i18n/translator';
import type { CollectionType } from '$lib/databases/collection.types';
import type { SiteTargetType } from '$lib/site/site.utils';

import { maskAddress } from '../record.utils';

type RecordListPropsType = {
  collection: CollectionType;
  onDelete: (id: string, label: string) => void;
  target: SiteTargetType;
};

const RecordList = ({
  collection,
  onDelete,
  target,
}: RecordListPropsType) => {
  const {
    interfaceState: {
      areValuesMasked,
    },
  } = useApp();
  const {
    rich,
    text,
  } = useTranslator();
  // ! Without its count: a deletion changes it, and the pages already shown would be dropped.
  const collectionId = {
    database: collection.database,
    name: collection.name,
  };
  const [
    openId,
    setOpenId,
  ] = useState<string | null>(null);
  const {
    data,
    error,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useRecords(target, collectionId);
  const {
    data: openValue,
    error: openError,
  } = useRecord(target, collectionId, areValuesMasked ? null : openId);
  const failure = error && <ErrorText>{text(readFailure(error))}</ErrorText>;

  if (!data) {
    return failure && <div className="p-3.5">{failure}</div>;
  }

  const records = data.pages.flatMap((page) => page.records);
  const total = data.pages.at(-1)?.total ?? 0;

  if (records.length === 0 && !failure) {
    return <EmptyState icon={Inbox} text={text('records.empty.text')} title={text('records.empty.title')} />;
  }

  return (
    <>
      <ul>
        {records.map(({
          id,
          label: fullLabel,
          preview,
        }) => {
          const label = preview === null && areValuesMasked ? maskAddress(fullLabel) : fullLabel;
          const isOpen = id === openId && preview !== null && !areValuesMasked;

          return (
            <li key={id}>
              <div
                className="flex items-center border-b [content-visibility:auto] focus-within:bg-hover hover:bg-hover"
                style={{
                  containIntrinsicSize: `auto ${String(ROW_HEIGHT)}px`,
                }}
              >
                {preview === null
                  ? <span className="min-w-0 flex-1 py-1.5 pl-3.5 font-mono text-[12.5px] wrap-anywhere">{label}</span>
                  : (
                      <button
                        aria-expanded={isOpen}
                        className="grid min-w-0 flex-1 grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 py-1.5 pl-3.5 text-left focus-visible:-outline-offset-2"
                        onClick={() => {
                          setOpenId(isOpen ? null : id);
                        }}
                        type="button"
                      >
                        <CutText className="text-[13px] font-semibold">{label}</CutText>
                        <span className="truncate font-mono text-[12.5px] text-muted-foreground">
                          {areValuesMasked ? MASK : preview}
                        </span>
                      </button>
                    )}
                <IconButton
                  className="mr-1.5 size-7"
                  icon={Trash}
                  label={text('action.delete')}
                  onClick={() => {
                    onDelete(id, label);
                  }}
                  target={label}
                  tone={IconButtonTone.DANGER}
                />
              </div>
              {isOpen && openError && <div className="border-b p-3.5"><ErrorText>{text(readFailure(openError))}</ErrorText></div>}
              {isOpen && openValue !== undefined && (
                <div className="grid grid-cols-[minmax(0,1fr)] gap-1.5 border-b p-3.5">
                  <p className="text-[13px] font-semibold wrap-anywhere">{label}</p>
                  <JsonCode
                    label={{
                      'aria-label': label,
                    }}
                    source={indentJson(openValue) ?? openValue}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {failure && <div className="px-3.5 pt-3.5">{failure}</div>}
      {hasNextPage && (
        <div className="grid justify-items-center gap-2 p-3.5">
          <p className="text-[13px] text-muted-foreground">
            {rich('records.shown', {
              shown: records.length,
              total,
            })}
          </p>
          <Button
            isPending={isFetchingNextPage}
            onClick={() => {
              void fetchNextPage();
            }}
            variant={ButtonVariant.OUTLINE}
          >
            {text('action.showMore')}
          </Button>
        </div>
      )}
    </>
  );
};

export default RecordList;
