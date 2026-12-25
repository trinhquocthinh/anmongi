import { readErrorCode } from "../../../shared/utils/errors/commandErrors";
import { getErrorMessage } from "../../../shared/utils/errors/getErrorMessage";

export interface OnboardingSaveError {
  target: "servings" | "favorites" | "member" | "submit";
  memberId?: string;
  message: string;
  canReload?: boolean;
}

const MEMBER_FIELD_ERROR_CODES = new Set([
  "ERR_PREFERENCE_CONFLICT",
  "ERR_INVALID_MEMBER_PREFERENCE",
  "ERR_FREE_TEXT_ON_MEMBER_FORBIDDEN",
  "ERR_NOT_FOUND",
]);

export const MEMBERS_CHANGED_ERROR: OnboardingSaveError = {
  target: "submit",
  message: "Thành viên trong nhà vừa thay đổi. Bạn kiểm tra lại rồi lưu nhé.",
};

export function classifyMemberSaveError(
  memberId: string,
  error: unknown,
): OnboardingSaveError {
  const code = readErrorCode(error);
  const message = getErrorMessage(error);
  if (code !== null && MEMBER_FIELD_ERROR_CODES.has(code)) {
    return {
      target: "member",
      memberId,
      message,
      canReload: code === "ERR_NOT_FOUND",
    };
  }
  return { target: "submit", message };
}

export function classifyProfileSaveError(error: unknown): OnboardingSaveError {
  const code = readErrorCode(error);
  const message = getErrorMessage(error);
  if (code === "ERR_INVALID_SERVINGS") {
    return { target: "servings", message };
  }
  if (code === "ERR_DISH_NOT_FOUND") {
    return { target: "favorites", message };
  }
  return { target: "submit", message };
}
