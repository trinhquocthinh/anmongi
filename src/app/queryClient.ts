import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "../shared/api/ApiError";
import { NetworkError } from "../shared/api/NetworkError";

const MAX_RETRIES = 2;
const STALE_TIME_MS = 30_000;

function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_RETRIES) {
    return false;
  }
  if (error instanceof NetworkError) {
    return true;
  }
  if (error instanceof ApiError) {
    if (error.status >= 400 && error.status < 500) {
      return false;
    }
    return error.status >= 500;
  }
  return false;
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: shouldRetryQuery,
        refetchOnWindowFocus: false,
        staleTime: STALE_TIME_MS,
      },
      mutations: {
        retry: false,
      },
    },
  });
}
