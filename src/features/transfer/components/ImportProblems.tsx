import { ChevronRight } from 'lucide-react';

import { useApp } from '$features/app/app.context';
import { MASK } from '$features/entries/value.utils';
import { useTranslator } from '$i18n/translator';
import { MAX_NAME_AND_VALUE_BYTES } from '$lib/cookies/cookie-validation.utils';
import { ImportProblem, type ImportProblemType } from '$lib/transfer/transfer.types';

const MAX_SHOWN = 50;

type ImportProblemsPropsType = {
  problems: ImportProblemType[];
};

const ImportProblems = ({
  problems,
}: ImportProblemsPropsType) => {
  const {
    interfaceState: {
      areValuesMasked,
    },
  } = useApp();
  const {
    rich,
    text,
  } = useTranslator();

  return (
    <details className="group rounded-sm border border-border-strong text-[13px]" open={true}>
      <summary className="flex list-none items-center gap-2 px-3 py-2 hover:bg-hover">
        <ChevronRight aria-hidden={true} className="size-4 shrink-0 text-muted-foreground transition-[rotate] duration-120 group-open:rotate-90" />
        <span>
          {rich('import.problems', {
            count: problems.length,
          })}
        </span>
      </summary>
      <ul className="border-t">
        {problems.slice(0, MAX_SHOWN).map(({
          entry,
          issue,
          problem,
        }, index) => (
          <li className="grid grid-cols-[minmax(0,1fr)_fit-content(65%)] gap-3 border-b px-3 py-1.5 last:border-b-0" key={`${entry}-${String(index)}`}>
            {/* ! Without a name, the entry is the pasted text itself: maybe a value. */}
            <b className="wrap-anywhere">{areValuesMasked && problem === ImportProblem.MISSING_NAME ? MASK : entry}</b>
            <span className="text-muted-foreground">
              {issue === undefined
                ? text(`problem.${problem}`)
                : rich(`issue.${issue}`, {
                    limit: MAX_NAME_AND_VALUE_BYTES,
                  })}
            </span>
          </li>
        ))}
        {problems.length > MAX_SHOWN && (
          <li className="px-3 py-1.5 text-muted-foreground">
            {rich('import.problems.more', {
              count: problems.length - MAX_SHOWN,
            })}
          </li>
        )}
      </ul>
    </details>
  );
};

export default ImportProblems;
