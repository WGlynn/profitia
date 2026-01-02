import axios, { AxiosInstance, AxiosError } from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

/**
 * Axios instance with default configuration
 */
export const apiClient: AxiosInstance = axios.create({
  baseURL: `${API_URL}/api/v1`,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * Request interceptor to add auth token
 */
apiClient.interceptors.request.use(
  (config) => {
    // Get token from localStorage
    const token = localStorage.getItem('auth_token');

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

/**
 * Response interceptor for error handling
 */
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response) {
      // Server responded with error status
      const status = error.response.status;
      const data = error.response.data as any;

      switch (status) {
        case 401:
          // Unauthorized - clear token and redirect to login
          localStorage.removeItem('auth_token');
          if (typeof window !== 'undefined') {
            window.location.href = '/';
          }
          break;

        case 403:
          // Forbidden
          console.error('Access forbidden:', data.error?.message);
          break;

        case 404:
          // Not found
          console.error('Resource not found:', data.error?.message);
          break;

        case 429:
          // Rate limit exceeded
          console.error('Rate limit exceeded. Please try again later.');
          break;

        case 500:
          // Server error
          console.error('Server error:', data.error?.message);
          break;

        default:
          console.error('API error:', data.error?.message || 'Unknown error');
      }
    } else if (error.request) {
      // Request made but no response
      console.error('Network error: No response from server');
    } else {
      // Error setting up request
      console.error('Request error:', error.message);
    }

    return Promise.reject(error);
  }
);

/**
 * Set auth token
 */
export const setAuthToken = (token: string) => {
  localStorage.setItem('auth_token', token);
};

/**
 * Clear auth token
 */
export const clearAuthToken = () => {
  localStorage.removeItem('auth_token');
};

/**
 * Get current auth token
 */
export const getAuthToken = (): string | null => {
  return localStorage.getItem('auth_token');
};

/**
 * Type-safe API methods
 */
export const api = {
  // Traders
  traders: {
    register: (address: string) => apiClient.post('/traders/register', { address }),
    getProfile: (address: string) => apiClient.get(`/traders/${address}`),
    getStats: (address: string) => apiClient.get(`/traders/${address}/stats`),
    getEvaluations: (address: string) => apiClient.get(`/traders/${address}/evaluations`),
    getPositions: (address: string, closed?: boolean) =>
      apiClient.get(`/traders/${address}/positions`, { params: { closed } }),
  },

  // Markets
  markets: {
    list: (params?: { category?: string; approved?: boolean }) =>
      apiClient.get('/markets', { params }),
    getDetail: (id: string) => apiClient.get(`/markets/${id}`),
    getPositions: (id: string) => apiClient.get(`/markets/${id}/positions`),
    getPrice: (id: string) => apiClient.get(`/markets/${id}/price`),
  },

  // Evaluation
  evaluation: {
    start: (data: { address: string; startingBalance: string }) =>
      apiClient.post('/evaluation/start', data),
    executeTrade: (data: any) => apiClient.post('/evaluation/trade', data),
    getStatus: (id: string) => apiClient.get(`/evaluation/${id}/status`),
    getTrades: (id: string) => apiClient.get(`/evaluation/${id}/trades`),
    getPerformance: (id: string) => apiClient.get(`/evaluation/${id}/performance`),
  },

  // Funded trading
  funded: {
    executeTrade: (data: any) => apiClient.post('/funded/trade', data),
    closeTrade: (positionId: string) => apiClient.post('/funded/close', { positionId }),
    getPositions: (accountId: string) => apiClient.get(`/funded/${accountId}/positions`),
    getPnL: (accountId: string) => apiClient.get(`/funded/${accountId}/pnl`),
    getHistory: (accountId: string) => apiClient.get(`/funded/${accountId}/history`),
  },

  // Risk
  risk: {
    getExposure: () => apiClient.get('/risk/exposure'),
    getLimits: () => apiClient.get('/risk/limits'),
    getTraderRisk: (address: string) => apiClient.get(`/risk/trader/${address}`),
    checkTrade: (data: any) => apiClient.post('/risk/check', data),
  },

  // Stats
  stats: {
    getProtocol: () => apiClient.get('/stats/protocol'),
    getLeaderboard: () => apiClient.get('/stats/leaderboard'),
    getMarketStats: () => apiClient.get('/stats/markets'),
  },
};
