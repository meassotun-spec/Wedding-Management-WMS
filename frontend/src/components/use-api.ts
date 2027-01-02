'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch, errorMessage } from '@/lib/api';

/** Loads `path`, ignoring late replies after the path changes. Pass null to wait. */
export function useApi<T>(path: string | null) {
  const [state, setState] = useState<{ path: string | null; data: T | null; error: string }>({
    path: null, data: null, error: '',
  });
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    apiFetch<T>(path)
      .then((data) => { if (!cancelled) setState({ path, data, error: '' }); })
      .catch((err: unknown) => {
        if (!cancelled) setState((prev) => ({ path, data: prev.path === path ? prev.data : null, error: errorMessage(err) }));
      });
    return () => { cancelled = true; };
  }, [path, revision]);

  const reload = useCallback(() => setRevision((n) => n + 1), []);
  // Never expose another wedding's data while the new path is loading.
  const current = state.path === path;
  return { data: current ? state.data : null, error: current ? state.error : '', loading: !current, reload };
}

/** Runs one request at a time and keeps its success or error message. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const lock = useRef(false);

  const clear = useCallback(() => { setError(''); setMessage(''); }, []);

  /** Resolves to true when the action succeeded. A returned string becomes the message. */
  const run = useCallback(async (action: () => Promise<string | void>): Promise<boolean> => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      setMessage((await action()) || '');
      return true;
    } catch (err: unknown) {
      setError(errorMessage(err));
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, []);

  return { busy, error, message, run, clear };
}
