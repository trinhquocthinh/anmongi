import { randomUUID } from "node:crypto";
import {
  PROCUREMENT_ERRORS,
  type ProcurementErrorCode,
} from "@trinhquocthinh/contracts";

export class MockError extends Error {
  constructor(
    readonly code: ProcurementErrorCode,
    readonly details?: unknown,
  ) {
    super(PROCUREMENT_ERRORS[code].message);
  }
}

export function errorResult(error: unknown) {
  // Lỗi ngoài dự kiến là lỗi của mock, phải in ra vì client chỉ thấy mã 500.
  if (!(error instanceof MockError)) console.error("[anmongi mock]", error);
  const failure =
    error instanceof MockError ? error : new MockError("ERR_INTERNAL");
  return {
    status: PROCUREMENT_ERRORS[failure.code].status,
    body: {
      error: {
        code: failure.code,
        message: failure.message,
        requestId: randomUUID(),
        ...(failure.details === undefined ? {} : { details: failure.details }),
      },
    },
  };
}

export function parse<T>(
  schema: { safeParse(value: unknown): { success: boolean; data?: T } },
  value: unknown,
): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new MockError("ERR_VALIDATION");
  return result.data as T;
}

export function servings(value: number): number {
  if (!Number.isInteger(value) || value < 1)
    throw new MockError("ERR_INVALID_SERVINGS");
  return value;
}
