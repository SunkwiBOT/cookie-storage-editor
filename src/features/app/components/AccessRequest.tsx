import { useQueryClient } from '@tanstack/react-query';
import { KeyRound } from 'lucide-react';
import type { ReactNode } from 'react';

import Button, { ButtonVariant } from '$components/common/Button';
import EmptyState from '$components/common/EmptyState';
import { useTranslator } from '$i18n/translator';
import { ALL_SITES_PATTERN, requestAccess } from '$lib/access/access';
import { logError } from '$lib/log.utils';

import { useApp } from '../app.context';
import { isClosedByBrowser } from '../open-page.utils';

type AccessRequestPropsType = {
  text: ReactNode;
  title: string;
} & ({
  siteOrigins: string[];
} | {
  // ! Only all sites can be asked for.
  siteOrigins: null;
});

const AccessRequest = ({
  siteOrigins,
  text: explanation,
  title,
}: AccessRequestPropsType) => {
  const {
    surface,
  } = useApp();
  const {
    text,
  } = useTranslator();
  const client = useQueryClient();

  const request = (origins: string[]): void => {
    requestAccess(origins)
      .then(() => client.invalidateQueries())
      .catch((e: unknown) => {
        logError('Asking for access', e);
      });

    // ! Firefox shows its question behind the popup: closing it uncovers the question, and the answer still counts.
    if (isClosedByBrowser(surface)) {
      window.close();
    }
  };

  return (
    <EmptyState icon={KeyRound} text={explanation} title={title}>
      <div className="flex flex-wrap justify-center gap-2">
        {siteOrigins && (
          <Button
            onClick={() => {
              request(siteOrigins);
            }}
            variant={ButtonVariant.PRIMARY}
          >
            {text('access.site')}
          </Button>
        )}
        <Button
          onClick={() => {
            request([
              ALL_SITES_PATTERN,
            ]);
          }}
          variant={siteOrigins ? ButtonVariant.OUTLINE : ButtonVariant.PRIMARY}
        >
          {text('access.all')}
        </Button>
      </div>
    </EmptyState>
  );
};

export default AccessRequest;
