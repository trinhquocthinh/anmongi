import { createUuidV7 } from "./createUuidV7";

export interface PendingCommand {
  signature: string;
  commandId: string;
}

export function getOrCreateCommandId(
  current: PendingCommand | undefined,
  signature: string,
): PendingCommand {
  if (current && current.signature === signature) {
    return current;
  }
  return { signature, commandId: createUuidV7() };
}
