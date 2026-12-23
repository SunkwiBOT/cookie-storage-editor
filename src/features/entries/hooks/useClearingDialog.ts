import { Trash } from 'lucide-react';

import type { ConfirmedActionType } from '$components/common/ConfirmDialog';
import { useApp } from '$features/app/app.context';
import { useTranslator } from '$i18n/translator';

type ClearingType = {
  action: ConfirmedActionType;
  count: number;
};

// ! `results` is `null` when the search hides nothing, or everything.
const useClearingDialog = (): (everything: ClearingType, results: ClearingType | null) => void => {
  const {
    confirm,
  } = useApp();
  const {
    text,
  } = useTranslator();

  return (everything, results) => {
    confirm({
      ...results
        ? {
            choices: [
              {
                ...results.action,
                title: text('dialog.clear.results', {
                  count: results.count,
                }),
              },
              {
                ...everything.action,
                title: text('dialog.clear.all', {
                  count: everything.count,
                }),
              },
            ],
          }
        : everything.action,
      icon: Trash,
      label: text(results ? 'action.delete' : 'action.deleteAll'),
      pendingLabel: text('action.deleting'),
      title: text(results ? 'dialog.clearResults.title' : 'dialog.clear.title'),
    });
  };
};

export default useClearingDialog;
