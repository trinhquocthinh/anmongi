import {
  PROCUREMENT_ERRORS,
  type ProcurementErrorCode,
} from "@trinhquocthinh/contracts";
import { describe, expect, it, vi } from "vitest";
import { getErrorMessage } from "../utils/errors/getErrorMessage";
import { ApiError } from "./ApiError";
import { createHttpClient } from "./httpClient";
import { NetworkError } from "./NetworkError";

type CatalogRow = readonly [ProcurementErrorCode, number, string];

// prettier-ignore
const EXPECTED_ERROR_CATALOG: ReadonlyArray<CatalogRow> = [
  ["ERR_INVALID_SERVINGS", 422, "Số phần nấu phải là số nguyên lớn hơn hoặc bằng 1."],
  ["ERR_INVALID_MEMBER_PREFERENCE", 422, "Sở thích và cách nấu chỉ được chọn từ danh mục có sẵn của ứng dụng."],
  ["ERR_PREFERENCE_CONFLICT", 422, 'Một nguyên liệu không thể nằm đồng thời ở cả mục "thích" và "không ăn".'],
  ["ERR_FREE_TEXT_ON_MEMBER_FORBIDDEN", 400, "Mục sở thích thành viên không hỗ trợ nhập chữ tự do."],
  ["ERR_DISH_NAME_REQUIRED", 422, "Vui lòng nhập tên món ăn (tối đa 120 ký tự)."],
  ["ERR_MAIN_INGREDIENT_REQUIRED", 422, "Món ăn cần có ít nhất một nguyên liệu chính hợp lệ."],
  ["ERR_DISH_NOT_FOUND", 404, "Không tìm thấy món ăn này trong sổ món của nhà mình."],
  ["ERR_INVALID_SHELF_LIFE_CATEGORY", 422, "Món này chưa thuộc nhóm đồ có hạn cần Bếp nhà nhớ giùm."],
  ["ERR_INVALID_STORAGE_ZONE", 422, "Vị trí cất đồ chỉ nhận ngăn mát, ngăn đông hoặc bên ngoài."],
  ["ERR_LOT_ALREADY_CLOSED", 409, "Lô đồ này đã được xác nhận dùng hết hoặc đã bỏ trước đó."],
  ["ERR_PLANNED_QUEUE_FULL", 422, 'Danh sách "Món sắp nấu" chỉ giữ tối đa 7 món cùng lúc.'],
  ["ERR_INVALID_REORDER_PAYLOAD", 422, "Danh sách sắp thứ tự cần khớp đúng các món đang chờ nấu hiện tại."],
  ["ERR_STALE_QUEUE_VERSION", 409, 'Danh sách "Món sắp nấu" vừa thay đổi trên thiết bị khác — vui lòng tải lại.'],
  ["ERR_STALE_PLANNED_DISH_VERSION", 409, "Món này vừa được cập nhật trên thiết bị khác — vui lòng xem bản mới nhất."],
  ["ERR_PLANNED_DISH_NOT_PLANNED", 409, "Món này không còn ở trạng thái đang chờ nấu nên không thể thao tác."],
  ["ERR_PLANNED_DISH_ALREADY_COOKED", 409, "Món này đã được xác nhận nấu xong trước đó."],
  ["ERR_SUPPLY_LABEL_REQUIRED", 422, "Vui lòng nhập tên mục cần mua (tối đa 200 ký tự)."],
  ["ERR_DUPLICATE_OPEN_SUPPLY_ITEM", 409, "Danh sách đi chợ đang có sẵn một mục cần mua trùng tên này."],
  ["ERR_CANNOT_RENAME_SYSTEM_SUPPLY_ITEM", 409, "Mục này tự sinh từ món sắp nấu — bạn có thể đổi món hoặc thêm mục mới nếu cần."],
  ["ERR_BOUGHT_ITEM_ALREADY_STORED", 409, "Mục đã mua này đã được cất vào Bếp nhà trước đó."],
  ["ERR_DUPLICATE_BATCH_ITEM", 422, "Danh sách mục gửi lên có chứa dòng bị trùng lặp."],
  ["ERR_CROSS_APP_SUPPLY_NEED_UNSUPPORTED", 422, "Phiên bản hiện tại chưa nhận yêu cầu mua đồng bộ trạng thái từ ứng dụng khác."],
  ["ERR_INVALID_STATE", 409, "Trạng thái hiện tại của mục này không cho phép thực hiện thao tác vừa chọn."],
  ["ERR_COMMAND_ID_CONFLICT", 409, "Mã định danh lệnh bị trùng với một thao tác khác; vui lòng thử lại."],
  ["ERR_COMMAND_EXPIRED", 422, "Lệnh thao tác đã quá cửa sổ đối chiếu 30 ngày nên không tự thực thi lại — vui lòng kiểm tra trạng thái hiện tại."],
  ["ERR_VALIDATION", 400, "Thông tin chưa hợp lệ."],
  ["ERR_UNAUTHENTICATED", 401, "Bạn cần đăng nhập lại."],
  ["ERR_FORBIDDEN_APP", 403, "Phiên đăng nhập này không dùng được cho ứng dụng này. Bạn mở lại ứng dụng nhé."],
  ["ERR_FORBIDDEN_ORIGIN", 403, "Yêu cầu không hợp lệ từ nguồn bên ngoài."],
  ["ERR_NOT_HOUSEHOLD_MEMBER", 403, "Tài khoản hiện không thuộc hộ gia đình này."],
  ["ERR_PLAN_REQUIRED", 403, "Tính năng này dành cho gói {requiredPlan}."],
  ["ERR_FORBIDDEN_ROLE", 403, "Thao tác này không thuộc quyền hiện tại của bạn trong hộ."],
  ["ERR_NOT_FOUND", 404, "Không tìm thấy."],
  ["ERR_HOUSEHOLD_DELETION_PENDING", 409, "Hộ gia đình đang trong thời gian chờ xóa nên tạm khóa ghi dữ liệu mới."],
  ["ERR_RATE_LIMITED", 429, "Bạn thử quá nhiều lần. Đợi một phút rồi thử lại."],
  ["ERR_INTERNAL", 500, "famizi đang gặp trục trặc. Bạn thử lại sau ít phút."],
  ["ERR_UNAVAILABLE", 503, "famizi đang bảo trì. Dữ liệu bạn ghi vẫn được giữ trên máy."],
];

const dummySchema = { parse: (value: unknown) => value };

describe("Danh mục 37 mã lỗi và getErrorMessage", () => {
  it("có đúng 37 mã và khớp khít tập mã của PROCUREMENT_ERRORS", () => {
    expect(EXPECTED_ERROR_CATALOG).toHaveLength(37);
    const expectedCodes = EXPECTED_ERROR_CATALOG.map(([code]) => code).sort();
    const contractCodes = Object.keys(PROCUREMENT_ERRORS).sort();
    expect(expectedCodes).toEqual(contractCodes);
  });

  it.each(EXPECTED_ERROR_CATALOG)(
    "xử lý đúng mã %s (HTTP %i)",
    async (code, status, expectedMessage) => {
      const requestId = "abcdef12-3456-4789-8abc-def012345678";
      const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: {
              code,
              message: "Thông điệp máy chủ bất kỳ",
              requestId,
            },
          }),
          { status, headers: { "Content-Type": "application/json" } },
        ),
      );

      const request = createHttpClient({ fetch: fetchMock });

      let caught: unknown;
      try {
        await request({ path: "/api/v1/kitchen/test", schema: dummySchema });
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(ApiError);
      const apiError = caught as ApiError;
      expect(apiError.code).toBe(code);
      expect(apiError.status).toBe(status);

      const displayed = getErrorMessage(apiError);
      if (code === "ERR_INTERNAL") {
        expect(displayed).toBe(`${expectedMessage} (mã hỗ trợ: abcdef12)`);
      } else {
        expect(displayed).toBe(expectedMessage);
      }
    },
  );

  it("thay thế {requiredPlan} cho ERR_PLAN_REQUIRED", () => {
    const error = new ApiError({
      status: 403,
      code: "ERR_PLAN_REQUIRED",
      message: "Plan required",
      requestId: "12345678-0000-4000-8000-000000000000",
      requiredPlan: "PREMIUM",
    });

    expect(getErrorMessage(error)).toBe("Tính năng này dành cho gói PREMIUM.");
  });

  it("giữ message máy chủ và gắn mã hỗ trợ cho mã ngoài danh mục", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            code: "ERR_FUTURE_UNKNOWN",
            message: "Dịch vụ đang nâng cấp tính năng mới.",
            requestId: "99887766-5544-4333-8222-111111111111",
          },
        }),
        { status: 418, headers: { "Content-Type": "application/json" } },
      ),
    );

    const request = createHttpClient({ fetch: fetchMock });

    let caught: unknown;
    try {
      await request({ path: "/api/v1/kitchen/test", schema: dummySchema });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).code).toBeNull();
    expect(getErrorMessage(caught)).toBe(
      "Dịch vụ đang nâng cấp tính năng mới. (mã hỗ trợ: 99887766)",
    );
  });

  it("trả thông điệp mặc định khi code null không có phong bì hợp lệ và trả thông điệp mất mạng cho NetworkError", () => {
    const proxyError = new ApiError({
      status: 502,
      code: null,
      message: "Bad Gateway",
      requestId: null,
      hasServerMessage: false,
    });

    expect(getErrorMessage(proxyError)).toBe(
      "Thao tác chưa thực hiện được. Bạn kiểm tra lại hoặc thử lại sau ít phút nhé.",
    );
    expect(getErrorMessage(new NetworkError())).toBe(
      "Bạn đang mất kết nối. Dữ liệu trên máy vẫn được giữ.",
    );
  });
});
