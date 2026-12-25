import {
  PROCUREMENT_ERRORS,
  type ProcurementErrorCode,
} from "@trinhquocthinh/contracts";
import { ApiError } from "./ApiError";
import { NetworkError } from "./NetworkError";
import { GENERIC_ERROR_MESSAGE } from "../constants/genericErrorMessage";

interface SchemaParser<T> {
  parse(input: unknown): T;
}

interface HttpRequestOptions {
  path: string;
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** `schema: null` dành cho lệnh không trả nội dung; còn lại bắt buộc có schema. */
export interface HttpRequestFn {
  <T>(options: HttpRequestOptions & { schema: SchemaParser<T> }): Promise<T>;
  (options: HttpRequestOptions & { schema: null }): Promise<void>;
}

export interface HttpClientHandlers {
  onUnauthenticated?: () => void;
  onKitchenNotFound?: () => void;
  onSuccess?: () => void;
}

interface HttpClientOptions extends HttpClientHandlers {
  fetch?: typeof globalThis.fetch;
}

/** Trình duyệt tự gộp `..`, `%2e%2e`, tab và `\\`; đường dẫn bị đổi khi chuẩn hóa là không hợp lệ. */
function assertValidApiPath(path: string): void {
  if (
    !path.startsWith("/api/") ||
    new URL(path, "https://x.invalid").pathname !== path.split(/[?#]/)[0]
  ) {
    throw new Error("Đường dẫn API không hợp lệ.");
  }
}

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (error instanceof Error && error.name === "AbortError")
  );
}

function isKnownErrorCode(value: unknown): value is ProcurementErrorCode {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(PROCUREMENT_ERRORS, value)
  );
}

function parseNonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  let rawText = "";
  try {
    rawText = await response.text();
  } catch (error) {
    if (isAbortError(error)) {
      throw error;
    }
  }

  let parsed: unknown = null;
  if (rawText.trim().length > 0) {
    try {
      parsed = JSON.parse(rawText) as unknown;
    } catch {
      parsed = null;
    }
  }

  const envelope =
    typeof parsed === "object" && parsed !== null && "error" in parsed
      ? (parsed as { error: unknown }).error
      : null;

  if (typeof envelope !== "object" || envelope === null) {
    return new ApiError({
      status: response.status,
      code: null,
      message: GENERIC_ERROR_MESSAGE,
      requestId: null,
      hasServerMessage: false,
    });
  }

  const record = envelope as Record<string, unknown>;
  const code = isKnownErrorCode(record.code) ? record.code : null;
  const serverMessage = parseNonEmptyString(record.message);
  const requestId = parseNonEmptyString(record.requestId);
  const requiredPlan = parseNonEmptyString(record.requiredPlan);

  return new ApiError({
    status: response.status,
    code,
    message: serverMessage ?? GENERIC_ERROR_MESSAGE,
    requestId,
    details: record.details,
    requiredPlan,
    hasServerMessage: serverMessage !== null,
  });
}

function shouldTriggerKitchenNotFound(path: string, error: ApiError): boolean {
  if (error.status !== 404 || error.code !== "ERR_NOT_FOUND") {
    return false;
  }
  const pathname = path.split("?")[0] ?? path;
  return (
    pathname.startsWith("/api/v1/kitchen/") &&
    pathname !== "/api/v1/kitchen/status"
  );
}

function toNetworkError(cause: unknown): unknown {
  return isAbortError(cause)
    ? cause
    : new NetworkError("Không thể kết nối tới máy chủ.", { cause });
}

async function parseSuccessResponse<T>(
  response: Response,
  schema: SchemaParser<T>,
): Promise<T> {
  let rawText: string;
  try {
    rawText = await response.text();
  } catch (error) {
    throw toNetworkError(error);
  }

  try {
    return schema.parse(JSON.parse(rawText));
  } catch {
    throw new ApiError({
      status: response.status,
      code: null,
      message: GENERIC_ERROR_MESSAGE,
      requestId: null,
      hasServerMessage: false,
    });
  }
}

function buildRequestInit({
  method = "GET",
  body,
  headers: extraHeaders,
  signal,
}: Omit<HttpRequestOptions, "path">): RequestInit {
  const headers: Record<string, string> = {};
  if (extraHeaders) {
    for (const [key, value] of Object.entries(extraHeaders)) {
      const lower = key.toLowerCase();
      if (lower !== "accept" && lower !== "content-type") {
        headers[key] = value;
      }
    }
  }
  headers.Accept = "application/json";
  const init: RequestInit = { method, credentials: "same-origin", headers };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }
  if (signal !== undefined) {
    init.signal = signal;
  }
  return init;
}

export function createHttpClient(
  options: HttpClientOptions = {},
): HttpRequestFn {
  const fetchFn =
    options.fetch ??
    ((input: RequestInfo | URL, init?: RequestInit) =>
      globalThis.fetch(input, init));

  async function request<T>(
    options: HttpRequestOptions & { schema: SchemaParser<T> },
  ): Promise<T>;
  async function request(
    options: HttpRequestOptions & { schema: null },
  ): Promise<void>;
  async function request<T>({
    path,
    schema,
    ...rest
  }: HttpRequestOptions & {
    schema: SchemaParser<T> | null;
  }): Promise<T | void> {
    assertValidApiPath(path);

    let response: Response;
    try {
      response = await fetchFn(path, buildRequestInit(rest));
    } catch (error) {
      throw toNetworkError(error);
    }

    if (!response.ok) {
      const apiError = await parseErrorResponse(response);
      if (apiError.status === 401) {
        options.onUnauthenticated?.();
      } else if (shouldTriggerKitchenNotFound(path, apiError)) {
        options.onKitchenNotFound?.();
      }
      throw apiError;
    }

    const result =
      schema === null
        ? undefined
        : await parseSuccessResponse(response, schema);
    options.onSuccess?.();
    return result;
  }

  return request;
}
