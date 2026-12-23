import { LoaderCircle, type LucideIcon } from 'lucide-react';
import { AlertDialog } from 'radix-ui';
import {
  type ReactNode,
  useEffect,
  useState,
} from 'react';

import useHandler from '$hooks/useHandler';
import { useTranslator } from '$i18n/translator';

import Button, { ButtonVariant } from './Button';
import OptionCard from './OptionCard';
import ScrollArea from './ScrollArea';

export type ConfirmedActionType = {
  description: ReactNode;
  // ! The description says why.
  isBlocked?: boolean;
  run: () => Promise<boolean>;
};

export type ConfirmationType = (ConfirmedActionType | {
  choices: (ConfirmedActionType & {
    title: string;
  })[];
}) & {
  icon?: LucideIcon;
  isHarmless?: true;
  label: string;
  pendingLabel: string;
  prepare?: () => Promise<ReactNode>;
  title: string;
};

type ConfirmDialogPropsType = {
  confirmation: ConfirmationType | null;
  // ! The one closed: running it may already have asked another question.
  onClose: (closed: ConfirmationType) => void;
};

const ConfirmDialog = ({
  confirmation,
  onClose,
}: ConfirmDialogPropsType) => {
  const {
    text,
  } = useTranslator();
  const [
    isPending,
    setIsPending,
  ] = useState(false);

  const [
    choice,
    setChoice,
  ] = useState<{
    index: number;
    of: ConfirmationType | null;
  }>({
    index: 0,
    of: null,
  });
  const [
    prepared,
    setPrepared,
  ] = useState<{
    content: ReactNode;
    of: ConfirmationType | null;
  }>({
    content: null,
    of: null,
  });
  const close = useHandler(onClose);

  useEffect(() => {
    if (!confirmation?.prepare) {
      return undefined;
    }

    let isCurrent = true;

    void confirmation.prepare().then((content) => {
      if (!isCurrent) {
        return;
      }

      if (content === null) {
        close(confirmation);
      } else {
        setPrepared({
          content,
          of: confirmation,
        });
      }
    });

    return () => {
      isCurrent = false;
    };
  }, [
    close,
    confirmation,
  ]);

  const isReady = !confirmation?.prepare || prepared.of === confirmation;
  const choices = confirmation && 'choices' in confirmation ? confirmation.choices : [];
  const chosenIndex = choice.of === confirmation ? choice.index : 0;
  const chosen = confirmation && 'run' in confirmation ? confirmation : choices[chosenIndex];

  const confirm = async (asked: ConfirmationType, run: ConfirmedActionType['run']): Promise<void> => {
    setIsPending(true);

    try {
      if (await run()) {
        onClose(asked);
      }
    } finally {
      setIsPending(false);
    }
  };

  return (
    <AlertDialog.Root
      key={confirmation?.title}
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending && confirmation) {
          onClose(confirmation);
        }
      }}
      open={confirmation !== null}
    >
      <AlertDialog.Portal>
        <AlertDialog.Overlay
          className="fixed inset-0 z-40 animate-in bg-overlay duration-120 fade-in-0"
          onClick={() => {
            if (!isPending && confirmation) {
              onClose(confirmation);
            }
          }}
        />
        {confirmation && chosen && (
          <AlertDialog.Content
            className="fixed top-1/2 left-1/2 z-40 flex max-h-[calc(100%-2rem)] w-[calc(100%-2rem)] max-w-90 -translate-1/2 animate-in flex-col gap-2.5 rounded-sm border border-border-strong bg-popover p-4.5 shadow-floating duration-150 fade-in-0 zoom-in-95"
          >
            <AlertDialog.Title className="text-base font-semibold">{confirmation.title}</AlertDialog.Title>
            <AlertDialog.Description asChild={true}>
              <div className="flex min-h-0 flex-col">
                <ScrollArea contentClassName="space-y-1.5 wrap-anywhere text-muted-foreground" hasAutoScrollbar={true}>
                  {chosen.description}
                  {confirmation.prepare && (isReady
                    ? prepared.content
                    : <LoaderCircle aria-hidden={true} className="mx-auto my-3 size-5 animate-spin" />)}
                </ScrollArea>
              </div>
            </AlertDialog.Description>
            {choices.length > 0 && (
              <div aria-label={confirmation.title} className="grid gap-1.5" role="radiogroup">
                {choices.map(({
                  title,
                }, index) => (
                  <OptionCard
                    isChecked={index === chosenIndex}
                    key={title}
                    name="confirmation-choice"
                    onSelect={() => {
                      if (!isPending) {
                        setChoice({
                          index,
                          of: confirmation,
                        });
                      }
                    }}
                    title={title}
                  />
                ))}
              </div>
            )}
            <div className="mt-1.5 flex flex-wrap justify-end gap-2">
              <AlertDialog.Cancel asChild={true}>
                <Button disabled={isPending} variant={ButtonVariant.OUTLINE}>{text('action.cancel')}</Button>
              </AlertDialog.Cancel>
              <Button
                disabled={!isReady || chosen.isBlocked}
                icon={confirmation.icon}
                isPending={isPending}
                onClick={() => {
                  void confirm(confirmation, chosen.run);
                }}
                variant={confirmation.isHarmless ? ButtonVariant.PRIMARY : ButtonVariant.DANGER_SOLID}
              >
                {isPending ? confirmation.pendingLabel : confirmation.label}
              </Button>
            </div>
          </AlertDialog.Content>
        )}
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
};

export default ConfirmDialog;
