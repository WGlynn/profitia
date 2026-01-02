import { QueryClient } from '@tanstack/react-query';

/**
 * React Query configuration
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Stale time: how long data is considered fresh
      staleTime: 1000 * 60, // 1 minute

      // Cache time: how long inactive data stays in cache
      gcTime: 1000 * 60 * 5, // 5 minutes (formerly cacheTime)

      // Retry failed requests
      retry: 3,
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),

      // Refetch on window focus
      refetchOnWindowFocus: true,

      // Refetch on reconnect
      refetchOnReconnect: true,

      // Don't refetch on mount if data is fresh
      refetchOnMount: false,
    },
    mutations: {
      // Retry mutations once
      retry: 1,
    },
  },
});

/**
 * Query keys factory for type safety
 */
export const queryKeys = {
  // Trader keys
  traders: {
    all: ['traders'] as const,
    detail: (address: string) => ['traders', address] as const,
    stats: (address: string) => ['traders', address, 'stats'] as const,
    evaluations: (address: string) => ['traders', address, 'evaluations'] as const,
    positions: (address: string) => ['traders', address, 'positions'] as const,
  },

  // Market keys
  markets: {
    all: ['markets'] as const,
    approved: () => ['markets', 'approved'] as const,
    detail: (id: string) => ['markets', id] as const,
    positions: (id: string) => ['markets', id, 'positions'] as const,
    price: (id: string) => ['markets', id, 'price'] as const,
  },

  // Evaluation keys
  evaluations: {
    all: ['evaluations'] as const,
    detail: (id: string) => ['evaluations', id] as const,
    status: (id: string) => ['evaluations', id, 'status'] as const,
    trades: (id: string) => ['evaluations', id, 'trades'] as const,
    performance: (id: string) => ['evaluations', id, 'performance'] as const,
  },

  // Funded account keys
  funded: {
    all: ['funded'] as const,
    account: (id: string) => ['funded', id] as const,
    positions: (id: string) => ['funded', id, 'positions'] as const,
    pnl: (id: string) => ['funded', id, 'pnl'] as const,
    history: (id: string) => ['funded', id, 'history'] as const,
  },

  // Risk keys
  risk: {
    exposure: () => ['risk', 'exposure'] as const,
    limits: () => ['risk', 'limits'] as const,
    trader: (address: string) => ['risk', 'trader', address] as const,
  },

  // Stats keys
  stats: {
    protocol: () => ['stats', 'protocol'] as const,
    leaderboard: () => ['stats', 'leaderboard'] as const,
    markets: () => ['stats', 'markets'] as const,
  },
};

/**
 * Optimistic update helper
 */
export const optimisticUpdate = <T>(
  queryKey: readonly unknown[],
  updater: (old: T | undefined) => T
) => {
  return {
    onMutate: async () => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey });

      // Snapshot previous value
      const previousData = queryClient.getQueryData<T>(queryKey);

      // Optimistically update
      queryClient.setQueryData<T>(queryKey, updater);

      return { previousData };
    },
    onError: (err: Error, variables: any, context: any) => {
      // Rollback on error
      if (context?.previousData) {
        queryClient.setQueryData<T>(queryKey, context.previousData);
      }
    },
    onSettled: () => {
      // Refetch after mutation
      queryClient.invalidateQueries({ queryKey });
    },
  };
};

/**
 * Prefetch helper
 */
export const prefetchQuery = async <T>(
  queryKey: readonly unknown[],
  fetcher: () => Promise<T>
) => {
  await queryClient.prefetchQuery({
    queryKey,
    queryFn: fetcher,
  });
};
