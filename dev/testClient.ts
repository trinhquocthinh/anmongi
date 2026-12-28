import { IncomingMessage, type ServerResponse } from "node:http";
import { Socket } from "node:net";
import { createDevMiddleware } from "./middleware";

export const commandId = (index = 1) =>
  `019b0000-0000-7000-8000-${String(index).padStart(12, "0")}`;

type Middleware = ReturnType<typeof createDevMiddleware>;

export function send(
  middleware: Middleware,
  path: string,
  init: RequestInit = {},
) {
  return new Promise<Response>((resolve, reject) => {
    const req = new IncomingMessage(new Socket());
    req.url = path;
    req.method = init.method ?? "GET";
    req.headers = Object.fromEntries(new Headers(init.headers).entries());
    const headers = new Headers();
    let status = 200;
    const res = {
      destroyed: false,
      writeHead(code: number, values: Record<string, string>) {
        status = code;
        Object.entries(values).forEach(([key, value]) =>
          headers.set(key, value),
        );
      },
      end(body?: string) {
        const empty = status === 204 || req.method === "HEAD";
        resolve(new Response(empty ? null : body, { status, headers }));
      },
    };
    middleware(req, res as unknown as ServerResponse, (error?: unknown) => {
      if (error) {
        reject(error);
        return;
      }
      headers.set("x-test-url", req.url ?? "");
      res.end(req.url);
    });
    if (typeof init.body === "string") req.push(Buffer.from(init.body));
    req.push(null);
  });
}

export async function startMock(backend = false, newKitchen = false) {
  const middleware = createDevMiddleware({
    backend,
    newKitchen,
    root: process.cwd(),
  });
  return {
    request: (path: string, init: RequestInit = {}) =>
      send(middleware, path, init),
    api: (
      path: string,
      method = "GET",
      body?: unknown,
      headers: Record<string, string> = {},
    ) =>
      send(middleware, "/api/v1/kitchen/" + path, {
        method,
        headers: {
          Cookie: "anmongi_mock_session=1",
          "Content-Type": "application/json",
          ...headers,
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }),
    close: async () => {},
  };
}

export type MockClient = Awaited<ReturnType<typeof startMock>>;
