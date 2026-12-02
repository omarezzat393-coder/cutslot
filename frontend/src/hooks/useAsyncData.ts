import { useCallback, useEffect, useState } from 'react';

/**
 * Loads data when the component appears and whenever `refreshKey` changes.
 * Also returns `reload` so a button handler can refresh after it changed something.
 */
export function useAsyncData<T>(load: () => Promise<T>, initial: T, refreshKey: unknown) {
  const [data, setData] = useState<T>(initial);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setData(await load());
      setError(null);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not load data.');
    }
    // `load` is recreated on every render; refreshKey is what should trigger a reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, error, reload };
}
