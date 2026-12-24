import { useEffect, useState } from 'react';

/**
 * Load a content list from the API, falling back to static data on error.
 */
export function useContentList<T>(
  load: () => Promise<T[]>,
  fallback: T[],
): { items: T[]; loading: boolean } {
  const [items, setItems] = useState<T[]>(fallback);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    load()
      .then((data) => {
        if (cancelled) return;
        setItems(Array.isArray(data) && data.length > 0 ? data : fallback);
      })
      .catch(() => {
        if (!cancelled) setItems(fallback);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // Intentionally once on mount — load/fallback are stable module refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { items, loading };
}

/**
 * Load a single content item from the API, falling back to a static getter.
 */
export function useContentItem<T>(
  id: string | undefined,
  load: (id: string) => Promise<T>,
  fallback: (id: string) => T | undefined,
): { item: T | undefined; loading: boolean } {
  const [loadedItem, setLoadedItem] = useState<{
    id: string;
    item: T | undefined;
  }>();

  useEffect(() => {
    if (!id) return;

    let cancelled = false;
    const local = fallback(id);

    load(id)
      .then((data) => {
        if (!cancelled) {
          setLoadedItem({ id, item: data || local });
        }
      })
      .catch(() => {
        if (!cancelled) setLoadedItem({ id, item: local });
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const item =
    loadedItem && loadedItem.id === id
      ? loadedItem.item
      : id
        ? fallback(id)
        : undefined;
  const loading = Boolean(id) && loadedItem?.id !== id;

  return { item, loading };
}
