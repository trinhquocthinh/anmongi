import { describe, expect, it } from "vitest";
import { getAccountsUrls } from "./accountsUrls";

describe("getAccountsUrls", () => {
  it("trả về accounts production cho anmongi.famizi.vn", () => {
    expect(getAccountsUrls("anmongi.famizi.vn")).toEqual({
      origin: "https://accounts.famizi.vn",
      household: "https://accounts.famizi.vn/household",
      logout: "https://accounts.famizi.vn/logout",
    });
  });

  it("trả về accounts SIT cho mọi hostname khác trong danh sách đóng", () => {
    const hosts = [
      "localhost",
      "127.0.0.1",
      "anmongi-sit.toniboy.io.vn",
      "evil.anmongi.famizi.vn",
      "anmongi.famizi.vn.evil.example",
      "",
    ];

    for (const host of hosts) {
      expect(getAccountsUrls(host)).toEqual({
        origin: "https://accounts-sit.toniboy.io.vn",
        household: "https://accounts-sit.toniboy.io.vn/household",
        logout: "https://accounts-sit.toniboy.io.vn/logout",
      });
    }
  });
});
