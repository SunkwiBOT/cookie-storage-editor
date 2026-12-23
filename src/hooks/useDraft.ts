export type DraftStoreType<Draft> = {
  // ! Only the fields the user changed: the others follow the source.
  changes: Partial<Draft>;
  onChange: (update: (changes: Partial<Draft>) => Partial<Draft>) => void;
};

type DraftType<Draft> = {
  change: (change: Partial<Draft>) => void;
  discard: () => void;
  draft: Draft;
  isDirty: boolean;
};

const isSame = (first: unknown, second: unknown): boolean => JSON.stringify(first) === JSON.stringify(second);

// ! `toSaved` gives what a save would write: a field may have changed without changing it.
const useDraft = <Draft extends object>(source: Draft, {
  changes,
  onChange,
}: DraftStoreType<Draft>, toSaved: (draft: Draft) => unknown): DraftType<Draft> => {
  const draft = {
    ...source,
    ...changes,
  };

  return {
    change: (change) => {
      onChange((current) => {
        const next = {
          ...current,
          ...change,
        };
        const kept: Partial<Draft> = {};

        for (const field in next) {
          if (!isSame(next[field], source[field])) {
            kept[field] = next[field];
          }
        }

        return kept;
      });
    },
    discard: () => {
      onChange(() => ({}));
    },
    draft,
    isDirty: !isSame(toSaved(draft), toSaved(source)),
  };
};

export default useDraft;
