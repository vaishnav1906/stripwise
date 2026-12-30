import { useCallback, useEffect, useState, type DependencyList } from "react";

export type AsyncState<T> = { loading: boolean; data: T | undefined; error: Error | undefined };

const LOADING = { loading: true, data: undefined, error: undefined };

/** Runs an async loader whenever `deps` change; ignores answers that arrive after the deps moved on. An answer is only
 *  ever given for the deps it was loaded for: one medicine's products must not stand under the next one's name while
 *  those load (batch 10A). `keep`: for a list whose rows stay on the page while it is read again. */
export function useAsync<T>(load: () => Promise<T>, deps: DependencyList, keep = false): AsyncState<T> & { retry: () => void } {
  const [state, setState] = useState<AsyncState<T> & { deps: DependencyList }>({ ...LOADING, deps });
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true, error: undefined }));
    load().then(
      (data) => live && setState({ loading: false, data, error: undefined, deps }),
      (error: unknown) => live && setState({ loading: false, data: undefined, error: error instanceof Error ? error : new Error(String(error)), deps }),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, attempt]);
  const { loading, data, error } = !keep && deps.some((d, i) => !Object.is(d, state.deps[i])) ? LOADING : state;
  return { loading, data, error, retry };
}
