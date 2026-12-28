import { existsSync, statSync } from "node:fs";
import { resolve, sep } from "node:path";
import type { IncomingMessage } from "node:http";

export const mockCookie =
  "anmongi_mock_session=1; Path=/; HttpOnly; SameSite=Lax";

export function hasSession(
  cookie: string | undefined,
  backend: boolean,
): boolean {
  return (cookie ?? "").split(";").some((part) => {
    const [name, ...rest] = part.trim().split("=");
    const value = rest.join("=");
    return backend
      ? name === "__Host-famizi_session" && value.trim().length > 0
      : name === "anmongi_mock_session" && value === "1";
  });
}

function safePath(value: string): boolean {
  return (
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.includes("\\") &&
    !Array.from(value).some(
      (char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127,
    )
  );
}

export function safeReturnTo(raw: string | null): string {
  if (!raw || !safePath(raw)) return "/today";
  try {
    const decoded = decodeURIComponent(raw);
    const url = new URL(raw, "http://dev.invalid");
    if (
      !safePath(decoded) ||
      url.origin !== "http://dev.invalid" ||
      !safePath(url.pathname)
    )
      return "/today";
    // Sau chuẩn hóa, /a/..//host không còn là đường dẫn an toàn để redirect.
    const normalized = url.pathname + url.search + url.hash;
    return safePath(decodeURIComponent(normalized)) ? normalized : "/today";
  } catch {
    return "/today";
  }
}

function isStatic(path: string, root: string): boolean {
  if (path === "/index.html") return false;
  return ["public", ""].some((folder) => {
    const base = resolve(root, folder);
    const file = resolve(base, `.${path}`);
    return (
      file.startsWith(base + sep) && existsSync(file) && statSync(file).isFile()
    );
  });
}

export function needsWelcome(
  req: IncomingMessage,
  backend: boolean,
  root: string,
): boolean {
  const path = new URL(req.url ?? "/", "http://dev.invalid").pathname;
  if (
    !["GET", "HEAD"].includes(req.method ?? "GET") ||
    !req.headers.accept?.includes("text/html")
  )
    return false;
  if (
    path === "/welcome.html" ||
    /^\/(api(?:\/|$)|@|src(?:\/|$)|node_modules(?:\/|$))/.test(path)
  )
    return false;
  return (
    !hasSession(req.headers.cookie, backend) &&
    !isStatic(decodeURIComponent(path), root)
  );
}
