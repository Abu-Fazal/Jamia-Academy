import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export function usePaginatedResource({
  token,
  fetcher,
  limit = 10,
  filters,
  onError,
  debounceMs = 300,
}) {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const filtersKey = JSON.stringify(filters || {});
  const filtersRef = useRef(filters || {});

  useEffect(() => {
    filtersRef.current = filters || {};
  }, [filters]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, debounceMs);

    return () => window.clearTimeout(timer);
  }, [debounceMs, searchInput]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    setIsLoading(true);
    setError("");

    fetcher(token, { page, limit, search: debouncedSearch, ...filtersRef.current }, controller.signal)
      .then((result) => {
        if (!isActive) {
          return;
        }

        const nextItems = Array.isArray(result?.items) ? result.items : [];
        const nextPagination = result?.pagination || null;

        setItems(nextItems);
        setPagination(nextPagination);

        if (nextPagination) {
          const totalPages = Number(nextPagination.totalPages) || 0;
          if (totalPages > 0 && page > totalPages) {
            setPage(totalPages);
          } else if (
            (Number(nextPagination.total) || 0) === 0 &&
            page !== 1
          ) {
            setPage(1);
          }
        }
      })
      .catch((requestError) => {
        if (!isActive || requestError?.name === "AbortError") {
          return;
        }
        const message = onError
          ? onError(requestError, "Unable to load records.")
          : "Unable to load records.";
        if (message) {
          setError(message);
        }
      })
      .finally(() => {
        if (isActive) {
          setIsLoading(false);
        }
      });

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [debouncedSearch, fetcher, filtersKey, limit, onError, page, reloadKey, token]);

  const reload = useCallback(() => {
    setReloadKey((value) => value + 1);
  }, []);

  const replaceItem = useCallback((updatedItem) => {
    if (!updatedItem?.id) {
      return;
    }
    setItems((previous) =>
      previous.map((item) => (item.id === updatedItem.id ? updatedItem : item))
    );
  }, []);

  const removeItem = useCallback((itemId) => {
    setItems((previous) => previous.filter((item) => item.id !== itemId));
  }, []);

  const prependItem = useCallback((createdItem) => {
    if (!createdItem) {
      return;
    }
    setItems((previous) => [
      createdItem,
      ...previous.filter((item) => item.id !== createdItem.id),
    ]);
  }, []);

  const total = useMemo(
    () => Number(pagination?.total) || items.length,
    [items.length, pagination?.total]
  );

  return {
    items,
    pagination,
    total,
    page,
    setPage,
    searchInput,
    setSearchInput,
    isLoading,
    error,
    reload,
    replaceItem,
    removeItem,
    prependItem,
  };
}
