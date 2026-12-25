import type { ProcurementErrorCode } from "@trinhquocthinh/contracts";

export interface ApiErrorInit {
  status: number;
  code: ProcurementErrorCode | null;
  message: string;
  requestId: string | null;
  details?: unknown;
  requiredPlan?: string | null;
  hasServerMessage?: boolean;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: ProcurementErrorCode | null;
  readonly requestId: string | null;
  readonly details: unknown;
  readonly requiredPlan: string | null;
  readonly hasServerMessage: boolean;

  constructor(init: ApiErrorInit) {
    super(init.message);
    this.name = "ApiError";
    this.status = init.status;
    this.code = init.code;
    this.requestId = init.requestId;
    this.details = init.details;
    this.requiredPlan = init.requiredPlan ?? null;
    this.hasServerMessage = init.hasServerMessage ?? false;
  }
}
