import { useEffect, useMemo, type DependencyList } from "react";

/** Memoises a bundle of geometries and disposes them on unmount. */
export function useGeometries<T extends Record<string, { dispose(): void }>>(create: () => T, deps: DependencyList): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/use-memo
  const value = useMemo(create, deps);
  useEffect(() => () => Object.values(value).forEach((g) => g.dispose()), [value]);
  return value;
}
