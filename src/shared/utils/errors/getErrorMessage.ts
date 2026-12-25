import { PROCUREMENT_ERRORS } from "@trinhquocthinh/contracts";
import { ApiError } from "../../api/ApiError";
import { NetworkError } from "../../api/NetworkError";
import { GENERIC_ERROR_MESSAGE } from "../../constants/genericErrorMessage";

const NETWORK_ERROR_MESSAGE =
  "Bạn đang mất kết nối. Dữ liệu trên máy vẫn được giữ.";

function appendSupportCode(message: string, requestId: string | null): string {
  if (!requestId) {
    return message;
  }
  return `${message} (mã hỗ trợ: ${requestId.slice(0, 8)})`;
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof NetworkError) {
    return NETWORK_ERROR_MESSAGE;
  }

  if (error instanceof ApiError) {
    if (error.code !== null) {
      const baseMessage = PROCUREMENT_ERRORS[error.code].message;
      if (error.code === "ERR_PLAN_REQUIRED" && error.requiredPlan !== null) {
        return baseMessage.replace("{requiredPlan}", error.requiredPlan);
      }
      if (error.code === "ERR_INTERNAL") {
        return appendSupportCode(baseMessage, error.requestId);
      }
      return baseMessage;
    }

    const baseMessage =
      error.hasServerMessage && error.message.trim().length > 0
        ? error.message.trim()
        : GENERIC_ERROR_MESSAGE;

    return appendSupportCode(baseMessage, error.requestId);
  }

  return GENERIC_ERROR_MESSAGE;
}
