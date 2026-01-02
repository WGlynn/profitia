import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryClient';
import { apiClient } from '@/lib/apiClient';

interface TraderProfile {
  address: string;
  status: string;
  registeredAt: string;
  evaluations: any[];
  fundedAccount: any;
  onChain: any;
}

interface TraderStats {
  totalEvaluations: number;
  passedEvaluations: number;
  successRate: number;
  totalTrades: number;
  fundedAccount: any;
}

/**
 * Hook to fetch trader profile
 */
export const useTraderProfile = (address: string | undefined) => {
  return useQuery({
    queryKey: queryKeys.traders.detail(address || ''),
    queryFn: async () => {
      const response = await apiClient.get<{ trader: TraderProfile }>(
        `/traders/${address}`
      );
      return response.data.trader;
    },
    enabled: !!address,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
};

/**
 * Hook to fetch trader statistics
 */
export const useTraderStats = (address: string | undefined) => {
  return useQuery({
    queryKey: queryKeys.traders.stats(address || ''),
    queryFn: async () => {
      const response = await apiClient.get<{ stats: TraderStats }>(
        `/traders/${address}/stats`
      );
      return response.data.stats;
    },
    enabled: !!address,
    staleTime: 1000 * 60 * 2, // 2 minutes
  });
};

/**
 * Hook to register as trader
 */
export const useRegisterTrader = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (address: string) => {
      const response = await apiClient.post('/traders/register', { address });
      return response.data.trader;
    },
    onSuccess: (data) => {
      // Invalidate and refetch trader data
      queryClient.invalidateQueries({
        queryKey: queryKeys.traders.detail(data.address),
      });
    },
    onError: (error: any) => {
      console.error('Registration failed:', error.response?.data?.error?.message);
    },
  });
};

/**
 * Hook to fetch trader evaluations
 */
export const useTraderEvaluations = (address: string | undefined) => {
  return useQuery({
    queryKey: queryKeys.traders.evaluations(address || ''),
    queryFn: async () => {
      const response = await apiClient.get(`/traders/${address}/evaluations`);
      return response.data.evaluations;
    },
    enabled: !!address,
  });
};

/**
 * Hook to fetch trader positions
 */
export const useTraderPositions = (
  address: string | undefined,
  filters?: { closed?: boolean }
) => {
  return useQuery({
    queryKey: [...queryKeys.traders.positions(address || ''), filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.closed !== undefined) {
        params.append('closed', filters.closed.toString());
      }

      const response = await apiClient.get(
        `/traders/${address}/positions?${params.toString()}`
      );
      return response.data.positions;
    },
    enabled: !!address,
    refetchInterval: 5000, // Refetch every 5 seconds for real-time updates
  });
};
