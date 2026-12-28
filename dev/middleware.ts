import type { IncomingMessage, ServerResponse } from "node:http";
import { handleApi } from "./api";
import { errorResult, MockError } from "./errors";
import { hasSession, mockCookie, needsWelcome, safeReturnTo } from "./session";
import { createState } from "./state";

interface Options {
  backend: boolean;
  newKitchen: boolean;
  root: string;
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let bytes = 0;
  let tooLarge = Number(req.headers["content-length"] ?? 0) > 1_048_576;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    bytes += buffer.length;
    if (bytes > 1_048_576) tooLarge = true;
    if (!tooLarge) chunks.push(buffer);
  }
  if (tooLarge) throw new MockError("ERR_VALIDATION");
  if (!bytes) return undefined;
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } catch {
    throw new MockError("ERR_VALIDATION");
  }
}

function json(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(body));
}

async function mockApi(
  req: IncomingMessage,
  res: ServerResponse,
  state: ReturnType<typeof createState>,
) {
  const url = new URL(req.url ?? "/", "http://dev.invalid");
  if (req.method === "GET" && url.pathname === "/api/auth/start") {
    res.writeHead(302, {
      "Set-Cookie": mockCookie,
      Location: safeReturnTo(url.searchParams.get("returnTo")),
      "Cache-Control": "no-store",
    });
    res.end();
    return;
  }
  if (!hasSession(req.headers.cookie, false))
    throw new MockError("ERR_UNAUTHENTICATED");
  if (req.method === "DELETE" && url.pathname === "/api/v1/sessions/current") {
    res.writeHead(204, {
      "Set-Cookie": `${mockCookie}; Max-Age=0`,
      "Cache-Control": "no-store",
    });
    res.end();
    return;
  }
  const body = await readBody(req);
  json(res, 200, handleApi(state, req.method ?? "GET", url, body, req.headers));
}

export function createDevMiddleware(options: Options) {
  const state = createState(options.newKitchen);
  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    try {
      if (needsWelcome(req, options.backend, options.root))
        req.url = "/welcome.html";
      const path = new URL(req.url ?? "/", "http://dev.invalid").pathname;
      if (options.backend || !/^\/api(?:\/|$)/.test(path)) {
        next();
        return;
      }
      void mockApi(req, res, state).catch((error) => {
        const result = errorResult(error);
        if (!res.destroyed) json(res, result.status, result.body);
      });
    } catch (error) {
      const result = errorResult(
        error instanceof URIError ? new MockError("ERR_VALIDATION") : error,
      );
      json(res, result.status, result.body);
    }
  };
}
