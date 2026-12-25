import { useEffect, useState } from 'react';

type Catalog<T> =
  | { status: 'idle' | 'loading' }
  | { status: 'ready'; options: T[] }
  | { status: 'failed'; error: string };

type LoadCatalog<T> = (signal: AbortSignal) => Promise<T[]>;

export function useCatalog<T>(load: LoadCatalog<T> | null) {
  const [result, setResult] = useState<{ load: LoadCatalog<T>; catalog: Catalog<T> }>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!load) return;
    const controller = new AbortController();
    void load(controller.signal).then(
      (options) => {
        if (!controller.signal.aborted) setResult({ load, catalog: { status: 'ready', options } });
      },
      (cause: unknown) => {
        if (controller.signal.aborted) return;
        const error = cause instanceof Error ? cause.message : 'Unable to load options.';
        setResult({ load, catalog: { status: 'failed', error } });
      },
    );
    return () => controller.abort();
  }, [load, attempt]);

  function retry() {
    setResult(undefined);
    setAttempt((previous) => previous + 1);
  }

  const catalog: Catalog<T> = !load
    ? { status: 'idle' }
    : result?.load === load
      ? result.catalog
      : { status: 'loading' };
  return { catalog, retry };
}
