import { useEffect, useState, type DependencyList } from "react";

export type AsyncState<T> = { loading: boolean; data: T | undefined; error: Error | undefined };

/** Runs an async loader whenever `deps` change; ignores answers that arrive after the deps moved on. */
export function useAsync<T>(load: () => Promise<T>, deps: DependencyList): AsyncState<T> {
  const [state, setState] = useState<AsyncState<T>>({ loading: true, data: undefined, error: undefined });
  useEffect(() => {
    let live = true;
    setState((s) => ({ loading: true, data: s.data, error: undefined }));
    load().then(
      (data) => live && setState({ loading: false, data, error: undefined }),
      (error: unknown) => live && setState({ loading: false, data: undefined, error: error instanceof Error ? error : new Error(String(error)) }),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}
