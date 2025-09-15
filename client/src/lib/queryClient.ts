import { QueryClient, QueryFunction, QueryCache, MutationCache } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";

interface RequestOptions {
  method?: string;
  body?: any;
  headers?: Record<string, string>;
  timeout?: number;
  retries?: number;
}

interface NetworkError extends Error {
  isNetworkError?: boolean;
  isDatabaseError?: boolean;
  isTimeoutError?: boolean;
  statusCode?: number;
}

// Error classification utility
function classifyError(error: Error, response?: Response): NetworkError {
  const networkError = error as NetworkError;
  const message = error.message.toLowerCase();
  
  // Network connectivity issues
  if (message.includes('network') || message.includes('fetch') || 
      message.includes('connection') || error.name === 'TypeError') {
    networkError.isNetworkError = true;
  }
  
  // Database connection issues
  if (message.includes('database') || message.includes('sql') || 
      message.includes('connection string') || response?.status === 503) {
    networkError.isDatabaseError = true;
  }
  
  // Timeout issues
  if (message.includes('timeout') || message.includes('aborted')) {
    networkError.isTimeoutError = true;
  }
  
  networkError.statusCode = response?.status;
  
  return networkError;
}

// Retry logic for different error types
function shouldRetry(error: NetworkError, attempt: number): boolean {
  if (attempt >= 3) return false;
  
  // Always retry network and timeout errors
  if (error.isNetworkError || error.isTimeoutError) return true;
  
  // Retry database errors (might be temporary)
  if (error.isDatabaseError) return true;
  
  // Retry 5xx server errors
  if (error.statusCode && error.statusCode >= 500) return true;
  
  // Don't retry 4xx client errors (except 408 timeout)
  if (error.statusCode && error.statusCode >= 400 && error.statusCode < 500) {
    return error.statusCode === 408; // Request timeout
  }
  
  return false;
}

// Calculate retry delay with exponential backoff
function getRetryDelay(attempt: number): number {
  return Math.min(1000 * Math.pow(2, attempt), 10000); // Max 10 seconds
}

// Enhanced fetch with timeout and retry logic
async function fetchWithRetry(
  url: string, 
  options: RequestInit & { timeout?: number; retries?: number } = {}
): Promise<Response> {
  const { timeout = 10000, retries = 3, ...fetchOptions } = options;
  
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);
      
      const response = await fetch(url, {
        ...fetchOptions,
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      // If successful or non-retryable error, return response
      if (response.ok || !shouldRetry(classifyError(new Error(`HTTP ${response.status}`), response), attempt)) {
        return response;
      }
      
      // If this is the last attempt, return the response anyway
      if (attempt === retries) {
        return response;
      }
      
      // Wait before retry
      await new Promise(resolve => setTimeout(resolve, getRetryDelay(attempt)));
      
    } catch (error) {
      const classifiedError = classifyError(error as Error);
      
      // If this is the last attempt or shouldn't retry, throw the error
      if (attempt === retries || !shouldRetry(classifiedError, attempt)) {
        throw classifiedError;
      }
      
      // Wait before retry
      await new Promise(resolve => setTimeout(resolve, getRetryDelay(attempt)));
    }
  }
  
  throw new Error('Max retries exceeded');
}

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    let errorMessage: string;
    let errorData: any = {};
    
    try {
      const text = await res.text();
      try {
        errorData = JSON.parse(text);
        errorMessage = errorData.message || text || res.statusText;
      } catch {
        errorMessage = text || res.statusText;
      }
    } catch {
      errorMessage = res.statusText;
    }
    
    const error = classifyError(new Error(errorMessage), res);
    error.statusCode = res.status;
    
    // Add user-friendly messages for common errors
    if (res.status === 503 || error.isDatabaseError) {
      error.message = 'Služba je dočasně nedostupná. Zkuste to prosím za chvilku.';
    } else if (res.status === 408 || error.isTimeoutError) {
      error.message = 'Požadavek vypršel. Zkontrolujte připojení a zkuste to znovu.';
    } else if (error.isNetworkError) {
      error.message = 'Problém s připojením. Zkontrolujte internetové připojení.';
    }
    
    throw error;
  }
}

export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const url = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const { timeout = 10000, retries = 3, ...requestOptions } = options;

  // Get auth token from localStorage
  const token = localStorage.getItem('auth_token');

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(requestOptions.headers || {}),
  };

  // Add Authorization header if token exists
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const response = await fetchWithRetry(url, {
      ...requestOptions,
      headers,
      timeout,
      retries
    });

    // Handle 401 errors specifically for token expiration
    if (response.status === 401 && token) {
      console.log('Token expired, clearing auth data and reloading');
      localStorage.removeItem("auth_token");
      localStorage.removeItem("auth_user");
      window.location.reload();
      throw new Error("Token expired, refreshing page");
    }

    await throwIfResNotOk(response);
    return response.json();
  } catch (error) {
    const classifiedError = error as NetworkError;
    
    // Log error for debugging
    console.error('API Request failed:', {
      endpoint,
      error: classifiedError.message,
      type: {
        network: classifiedError.isNetworkError,
        database: classifiedError.isDatabaseError,
        timeout: classifiedError.isTimeoutError
      },
      statusCode: classifiedError.statusCode
    });
    
    throw classifiedError;
  }
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey, signal }) => {
    try {
      const res = await fetchWithRetry(queryKey.join("/") as string, {
        credentials: "include",
        signal,
        timeout: 10000,
        retries: 2
      });

      if (unauthorizedBehavior === "returnNull" && res.status === 401) {
        return null;
      }

      await throwIfResNotOk(res);
      return await res.json();
    } catch (error) {
      const classifiedError = classifyError(error as Error);
      throw classifiedError;
    }
  };

// Export error classification utilities for use in components
export { classifyError, shouldRetry, getRetryDelay };
export type { NetworkError };

// Health check utility for monitoring connection status
export async function checkApiHealth(): Promise<boolean> {
  try {
    const response = await fetchWithRetry('/api/health', {
      method: 'HEAD',
      timeout: 5000,
      retries: 1
    });
    return response.ok;
  } catch {
    return false;
  }
}

// Utility to check if an error is retryable
export function isRetryableError(error: Error): boolean {
  const networkError = classifyError(error);
  return shouldRetry(networkError, 0);
}

// Global error handling for queries and mutations
const queryCache = new QueryCache({
  onError: (error) => {
    const networkError = error as NetworkError;
    
    // Don't show toast for auth errors (handled elsewhere)
    if (networkError.statusCode === 401 || networkError.statusCode === 403) {
      return;
    }
    
    // Show user-friendly error messages
    if (networkError.isDatabaseError) {
      toast({
        title: "Problém s databází",
        description: "Nepodařilo se načíst data. Zkuste to prosím za chvilku.",
        variant: "destructive"
      });
    } else if (networkError.isNetworkError) {
      toast({
        title: "Problém s připojením",
        description: "Zkontrolujte internetové připojení a zkuste to znovu.",
        variant: "destructive"
      });
    } else if (networkError.isTimeoutError) {
      toast({
        title: "Časový limit vypršel",
        description: "Požadavek trval příliš dlouho. Zkuste to znovu.",
        variant: "destructive"
      });
    }
  },
});

const mutationCache = new MutationCache({
  onError: (error) => {
    const networkError = error as NetworkError;
    
    // Don't show toast for auth errors (handled elsewhere)
    if (networkError.statusCode === 401 || networkError.statusCode === 403) {
      return;
    }
    
    // Show user-friendly error messages for mutations
    if (networkError.isDatabaseError) {
      toast({
        title: "Operace se nezdařila",
        description: "Problém s databází. Zkuste akci opakovat.",
        variant: "destructive"
      });
    } else if (networkError.isNetworkError) {
      toast({
        title: "Operace se nezdařila",
        description: "Problém s připojením. Zkuste akci opakovat.",
        variant: "destructive"
      });
    }
  },
});

export const queryClient = new QueryClient({
  queryCache,
  mutationCache,
  defaultOptions: {
    queries: {
      queryFn: async ({ queryKey, signal }) => {
        const token = localStorage.getItem("auth_token");
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };

        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }

        try {
          const response = await fetchWithRetry(queryKey.join("/") as string, {
            credentials: "include",
            headers,
            signal,
            timeout: 15000, // 15 second timeout for queries
            retries: 2 // 2 retries for queries
          });

          if (response.status === 401) {
            // Token expired or invalid
            console.log('Token expired, clearing auth data and reloading');
            localStorage.removeItem("auth_token");
            localStorage.removeItem("auth_user");
            window.location.reload();oad();
            return null;
          }

          await throwIfResNotOk(response);
          return await response.json();
        } catch (error) {
          const classifiedError = classifyError(error as Error);
          throw classifiedError;
        }
      },
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: 2 * 60 * 1000, // 2 minutes for user data
      gcTime: 10 * 60 * 1000, // 10 minutes cache retention
      retry: (failureCount, error) => {
        const networkError = error as NetworkError;
        
        // Don't retry auth errors
        if (networkError.statusCode === 401 || networkError.statusCode === 403) {
          return false;
        }
        
        // Retry network, database, and timeout errors up to 3 times
        if (networkError.isNetworkError || networkError.isDatabaseError || networkError.isTimeoutError) {
          return failureCount < 3;
        }
        
        // Retry 5xx errors up to 2 times
        if (networkError.statusCode && networkError.statusCode >= 500) {
          return failureCount < 2;
        }
        
        return false;
      },
      retryDelay: (attemptIndex) => getRetryDelay(attemptIndex),
    },
    mutations: {
      retry: (failureCount, error) => {
        const networkError = error as NetworkError;
        
        // Don't retry auth errors or client errors
        if (networkError.statusCode && networkError.statusCode >= 400 && networkError.statusCode < 500) {
          return false;
        }
        
        // Retry network and server errors once
        if (networkError.isNetworkError || networkError.isDatabaseError || 
            (networkError.statusCode && networkError.statusCode >= 500)) {
          return failureCount < 1;
        }
        
        return false;
      },
      retryDelay: (attemptIndex) => getRetryDelay(attemptIndex),
    },
  },
});