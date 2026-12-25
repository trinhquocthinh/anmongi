// Gửi lại đúng mã lệnh cũ sẽ bị từ chối mãi, lượt sau phải sinh mã mới
const REJECTED_COMMAND_ID_CODES = new Set([
  "ERR_COMMAND_EXPIRED",
  "ERR_COMMAND_ID_CONFLICT",
  "ERR_VALIDATION",
]);

export function readErrorCode(error: unknown): string | null {
  if (
    error instanceof Error &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string"
  ) {
    return (error as { code: string }).code;
  }
  return null;
}

export function isCommandIdRejected(error: unknown): boolean {
  const code = readErrorCode(error);
  return code !== null && REJECTED_COMMAND_ID_CODES.has(code);
}
