import { upsertKitchenProfileSchema } from "@trinhquocthinh/contracts";
import { describe, expect, it } from "vitest";
import { createUuidV7 } from "./createUuidV7";

const UUID_V7_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("createUuidV7", () => {
  it("sinh chuỗi UUIDv7 hợp lệ theo RFC 9562 và vượt qua schema của contracts", () => {
    const id = createUuidV7();
    expect(id).toMatch(UUID_V7_REGEX);

    const parsed = upsertKitchenProfileSchema.safeParse({
      clientCommandId: id,
      region: "MIXED",
      defaultServings: 2,
    });
    expect(parsed.success).toBe(true);
  });

  it("sinh các mã khác nhau giữa nhiều lần gọi liên tiếp", () => {
    const ids = new Set(Array.from({ length: 20 }, () => createUuidV7()));
    expect(ids.size).toBe(20);
  });
});
