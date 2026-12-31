// API requests always reach the network with the current cookie.
export {};

const worker = globalThis as unknown as {
  addEventListener(
    type: "fetch",
    listener: (event: {
      request: Request;
      respondWith(response: Promise<Response>): void;
    }) => void,
  ): void;
};
worker.addEventListener("fetch", (event) => {
  const { request } = event;
  if (
    request.mode !== "navigate" &&
    new URL(request.url).pathname.startsWith("/api/")
  ) {
    event.respondWith(fetch(event.request));
  }
});
