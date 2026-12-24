import { useEffect, useRef, useState } from 'react';

export function useSubmission() {
  const activeRequest = useRef<AbortController | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => activeRequest.current?.abort(), []);

  async function submit(request: (signal: AbortSignal) => Promise<void>) {
    if (activeRequest.current) return;

    const controller = new AbortController();
    activeRequest.current = controller;
    setPending(true);
    setError(null);

    try {
      await request(controller.signal);
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(cause instanceof Error ? cause.message : 'The request could not be completed.');
      }
    } finally {
      activeRequest.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return { pending, error, submit, clearError: () => setError(null) };
}
