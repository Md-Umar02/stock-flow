import { useEffect, useState } from 'react';

type Catalog<T> =
  { status: 'loading' } | { status: 'ready'; options: T[] } | { status: 'failed'; error: string };

export function useCatalog<T>(load: (signal: AbortSignal) => Promise<T[]>) {
  const [catalog, setCatalog] = useState<Catalog<T>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal).then(
      (options) => {
        if (!controller.signal.aborted) setCatalog({ status: 'ready', options });
      },
      (cause: unknown) => {
        if (controller.signal.aborted) return;
        const error = cause instanceof Error ? cause.message : 'Unable to load options.';
        setCatalog({ status: 'failed', error });
      },
    );
    return () => controller.abort();
  }, [load, attempt]);

  function retry() {
    setCatalog({ status: 'loading' });
    setAttempt((previous) => previous + 1);
  }

  return { catalog, retry };
}
