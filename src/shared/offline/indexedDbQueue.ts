import {
  procurementCaptureCommandSchema,
  type ProcurementCaptureCommand,
} from "@trinhquocthinh/contracts";
import { openDB, type DBSchema } from "idb";
import { createUuidV7 } from "../utils/ids/createUuidV7";
import { notifyQueue } from "./queueEvents";

export interface QueueRecord {
  accountId: string;
  command: ProcurementCaptureCommand;
  label: string;
  state: "PENDING" | "REJECTED";
  error?: { code: string; message: string };
}

interface QueueDatabase extends DBSchema {
  commands: { key: string; value: QueueRecord; indexes: { accountId: string } };
}

function database() {
  return openDB<QueueDatabase>("anmongi-offline", 1, {
    upgrade(db) {
      db.createObjectStore("commands", {
        keyPath: "command.clientCommandId",
      }).createIndex("accountId", "accountId");
    },
  });
}

export async function listRecords(accountId: string): Promise<QueueRecord[]> {
  const db = await database();
  try {
    return (await db.getAllFromIndex("commands", "accountId", accountId)).sort(
      (a, b) =>
        a.command.createdAt.localeCompare(b.command.createdAt) ||
        a.command.clientCommandId.localeCompare(b.command.clientCommandId),
    );
  } finally {
    db.close();
  }
}

export async function putRecord(record: QueueRecord): Promise<void> {
  const command = procurementCaptureCommandSchema.parse(record.command);
  if (command.actorAccountId !== record.accountId)
    throw new Error("Tài khoản thao tác không khớp.");
  const db = await database();
  try {
    await db.put("commands", { ...record, command });
  } finally {
    db.close();
  }
  notifyQueue();
}

export async function deleteRecord(clientCommandId: string): Promise<void> {
  const db = await database();
  try {
    await db.delete("commands", clientCommandId);
  } finally {
    db.close();
  }
  notifyQueue();
}

/** Chỉ đánh dấu khi lệnh còn trên máy: không ghi lại lệnh người dùng đã xoá. */
export async function markRejected(
  record: QueueRecord,
  error: NonNullable<QueueRecord["error"]>,
): Promise<void> {
  const db = await database();
  try {
    const tx = db.transaction("commands", "readwrite");
    const stored = await tx.store.get(record.command.clientCommandId);
    if (stored) await tx.store.put({ ...stored, state: "REJECTED", error });
    await tx.done;
  } finally {
    db.close();
  }
  notifyQueue();
}

export async function clearAccountRecords(accountId: string): Promise<void> {
  const db = await database();
  try {
    const tx = db.transaction("commands", "readwrite");
    const keys = await tx.store.index("accountId").getAllKeys(accountId);
    await Promise.all(keys.map((key) => tx.store.delete(key)));
    await tx.done;
  } finally {
    db.close();
  }
  notifyQueue();
}

export async function retryRecord(
  record: QueueRecord,
  payload = record.command.payload,
): Promise<void> {
  const clientCommandId = createUuidV7();
  const command = procurementCaptureCommandSchema.parse({
    ...record.command,
    payload,
    clientCommandId,
    createdAt: new Date(
      parseInt(clientCommandId.replaceAll("-", "").slice(0, 12), 16),
    ).toISOString(),
  });
  const db = await database();
  try {
    const tx = db.transaction("commands", "readwrite");
    const stored = await tx.store.get(record.command.clientCommandId);
    if (stored?.state === "REJECTED") {
      await tx.store.put({
        accountId: record.accountId,
        label: record.label,
        state: "PENDING",
        command,
      });
      await tx.store.delete(record.command.clientCommandId);
    }
    await tx.done;
  } finally {
    db.close();
  }
  notifyQueue();
}
