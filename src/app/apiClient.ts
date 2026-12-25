import {
  createHttpClient,
  type HttpClientHandlers,
} from "../shared/api/httpClient";

const listeners = new Set<HttpClientHandlers>();

export function subscribeHttpClientEvents(
  handlers: HttpClientHandlers,
): () => void {
  listeners.add(handlers);
  return () => {
    listeners.delete(handlers);
  };
}

export const appHttpClient = createHttpClient({
  onUnauthenticated: () => {
    for (const listener of listeners) {
      listener.onUnauthenticated?.();
    }
  },
  onKitchenNotFound: () => {
    for (const listener of listeners) {
      listener.onKitchenNotFound?.();
    }
  },
  onSuccess: () => {
    for (const listener of listeners) {
      listener.onSuccess?.();
    }
  },
});
