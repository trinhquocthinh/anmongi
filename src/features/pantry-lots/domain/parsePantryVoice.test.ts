import { describe, expect, it } from "vitest";
import { parsePantryText } from "./parsePantryText";

const fmt = (utterance: string) =>
  parsePantryText(utterance, { mode: "voice" }).map(
    (i) => `${i.kind}:${i.label}`,
  );

describe('parsePantryText (mode: "voice") — stress test câu nói tự nhiên phức tạp', () => {
  it("1. Câu dài có chuyện cho mượn 500.000đ rồi chèn thêm 'tôi còn mua thêm 2kg thịt ba chỉ' (không dấu phẩy)", () => {
    expect(
      fmt(
        "Hello Rồi OK Hôm nay tôi mua 5 kg thịt 6 con gà một con cá điêu hồng tươi rói 2 kg học năm củ hành tây sáu vĩ trứng cho bà kia mượn 500.000đ tôi còn mua thêm 2kg thịt ba chỉ",
      ),
    ).toEqual([
      "AMBIGUOUS:Thịt",
      "MATCHED:Thịt gà",
      "MATCHED:Cá điêu hồng",
      "MATCHED:Hành tây",
      "MATCHED:Trứng gà",
      "MATCHED:Thịt ba chỉ",
    ]);
  });

  it("2. Câu cho mượn có dấu chấm hoặc từ 'đưa/giữ' đứng trước món mua thêm", () => {
    expect(
      fmt("cho bà kia mượn 500.000đ. tôi còn mua thêm 2kg thịt ba chỉ"),
    ).toEqual(["MATCHED:Thịt ba chỉ"]);

    expect(
      fmt("tôi đưa bà kia giữ 500.000đ rồi ghé chợ mua 2 ký thịt ba chỉ"),
    ).toEqual(["MATCHED:Thịt ba chỉ"]);
  });

  it("3. Giá tiền 30k / 2 ký / 1 kí không bị cắt nhầm biên ASCII và không ăn số lượng món sau", () => {
    expect(fmt("mua bó rau muống 30k 2 con ga với 2 ký ga")).toEqual([
      "MATCHED:Rau muống",
      "MATCHED:Thịt gà",
    ]);
    expect(fmt("mua 2 ký ga với 1 kí cam tươi")).toEqual([
      "MATCHED:Thịt gà",
      "MATCHED:Cam",
    ]);
  });

  it("4. Giá tiền nói miệng + từ bắt đầu bằng đ + đồng âm 'đau tim'", () => {
    expect(
      fmt(
        "hết 50k đi mua 1 trái thơm với 200k đau tim quá mua thêm 1 bó cải ngọt",
      ),
    ).toEqual(["MATCHED:Dứa", "MATCHED:Cải ngọt"]);
  });

  it("5. Lỗi dấu STT trên âm tiết thứ 2 (hành tay, cá dieu hồng, trứng vit, thịt ba chi, hành tim)", () => {
    expect(
      fmt("mua hai củ hành tay với một con cá dieu hồng và hai hộp trứng vit"),
    ).toEqual([
      "MATCHED:Hành tây",
      "MATCHED:Cá điêu hồng",
      "MATCHED:Trứng vịt",
    ]);

    expect(fmt("mua nửa ký thịt ba chi với 2 bó hành tim tươi ngon")).toEqual([
      "MATCHED:Thịt ba chỉ",
      "MATCHED:Hành tím",
    ]);
  });

  it("6. Không ăn nhầm 'nấm' / 'nạm' thành số 'năm'", () => {
    expect(fmt("mua 1 nấm gói với 2 nạm miếng và 1 khay nấm kim châm")).toEqual(
      ["MATCHED:Nấm", "MATCHED:Nạm bò", "MATCHED:Nấm kim châm"],
    );
  });

  it("7. Chặn đồng âm đời thường (trên đường, giá rẻ, tiêu hết, có bầu, chả có, đậu xe)", () => {
    expect(
      fmt(
        "trên đường về ghé chợ mua rau muống giá rẻ lắm hôm nay tiêu hết 200k vợ đang có bầu nên mua thêm 1 con gà",
      ),
    ).toEqual(["MATCHED:Rau muống", "MATCHED:Thịt gà"]);

    expect(
      fmt(
        "đậu xe ngoài chợ hôm nay chả có gì ngon chả mua gì hết chỉ lấy 1 ký xoài",
      ),
    ).toEqual(["MATCHED:Xoài"]);
  });

  it("8. Chặn bỏ dấu nhầm cụm 2 từ đời thường (bà chỉ, cả hộp, đủ đủ) và tiền tố món ăn (gọi gà, sót cà chua)", () => {
    expect(
      fmt("bà chỉ đường vô siêu thị mua cả hộp sữa tươi với đủ đủ thứ luôn"),
    ).toEqual(["MATCHED:Sữa tươi"]);

    expect(fmt("nay nấu bí đỏ với gọi gà ăn tối")).toEqual([
      "MATCHED:Bí đỏ",
      "MATCHED:Thịt gà",
    ]);
  });

  it("9. Ý định nấu (kho tàu, kho tộ, luộc) vẫn nhận nguyên liệu tươi; đồ bán sẵn (gà rán, cháo gà, cá trắm) giữ UNKNOWN", () => {
    expect(
      fmt(
        "mua 1 ký thịt ba chỉ kho tàu với nửa ký cá lóc kho tộ và 1 bó rau muống luộc",
      ),
    ).toEqual(["MATCHED:Thịt ba chỉ", "MATCHED:Cá lóc", "MATCHED:Rau muống"]);

    expect(
      fmt(
        "hôm nay tôi mua một con cá trắm với hai hộp gà rán và một tô cháo gà",
      ),
    ).toEqual(["UNKNOWN:Cá trắm", "UNKNOWN:Gà rán", "UNKNOWN:Cháo gà"]);
  });

  it("10. Tính từ chợ / giới từ sau tên chung không làm hỏng món chuẩn", () => {
    expect(
      fmt(
        "mua 1 con gà đãi khách 2 hộp sữa uống sáng nửa ký cua rẻ lắm 1 bó hành ngoài chợ với 2 ký tôm sống nhảy tanh tách",
      ),
    ).toEqual([
      "MATCHED:Thịt gà",
      "MATCHED:Sữa tươi",
      "MATCHED:Cua",
      "AMBIGUOUS:Hành",
      "MATCHED:Tôm",
    ]);
  });

  it("11. Phủ định nhiều món, hết hàng ngoài chợ & đồ có sẵn trong tủ", () => {
    expect(
      fmt(
        "hôm nay không mua cà chua với dưa leo còn rau muống thì không mua được rau muống nên lấy 2 bó cải ngọt",
      ),
    ).toEqual(["MATCHED:Cải ngọt"]);

    expect(
      fmt(
        "trong tủ còn trứng với cà chua ngoài chợ hết cá lóc rồi nên nay chỉ mua 1 con cá điêu hồng thôi",
      ),
    ).toEqual(["MATCHED:Cá điêu hồng"]);
  });

  it("12. Tự sửa lời giữa câu ('à không', 'nhầm')", () => {
    expect(
      fmt("mua 2 ký thịt heo à không thịt bò với 1 con cá lóc nhầm cá thu"),
    ).toEqual(["MATCHED:Thịt bò", "MATCHED:Cá thu"]);
  });

  it("13. Số lượng ghép (một cân rưỡi, mười lăm) & từ loại 3 miền (bìa đậu, nải chuối, hột vịt, bí rợ)", () => {
    expect(
      fmt("mua một cân rưỡi ga với mười lăm quả trứng vịt và 2 nải chuối"),
    ).toEqual(["MATCHED:Thịt gà", "MATCHED:Trứng vịt", "MATCHED:Chuối"]);

    expect(
      fmt(
        "sáng ghé chợ mua 2 chục hột vịt 1 ký ba rọi nửa ký mướp đắng 1 trái bí rợ 2 bó rau bồ ngót với 1 trái thơm",
      ),
    ).toEqual([
      "MATCHED:Trứng vịt",
      "MATCHED:Thịt ba chỉ",
      "MATCHED:Khổ qua",
      "MATCHED:Bí đỏ",
      "MATCHED:Rau ngót",
      "MATCHED:Dứa",
    ]);

    expect(
      fmt(
        "mua 2 bìa đậu phụ 2 trái dưa chuột 1 ký súp lơ xanh 2 lạng mùi tàu với nửa ký sườn non",
      ),
    ).toEqual([
      "MATCHED:Đậu phụ",
      "MATCHED:Dưa leo",
      "MATCHED:Bông cải",
      "MATCHED:Ngò gai",
      "MATCHED:Sườn heo",
    ]);
  });

  it("14. Nhiều lượt Push-to-Talk nối bằng xuống dòng (\\n) không mất món lượt trước", () => {
    const multiTurn = [
      "Hello rồi OK hôm nay tôi mua 1 con cá điêu hồng cho bà kia mượn 500.000đ",
      "tôi còn mua thêm 2kg thịt ba chỉ với bó rau muống",
    ].join("\n");

    expect(fmt(multiTurn)).toEqual([
      "MATCHED:Cá điêu hồng",
      "MATCHED:Thịt ba chỉ",
      "MATCHED:Rau muống",
    ]);
  });

  it("15. Khử trùng món lặp, nhận đồ khô và trả rỗng khi chỉ nói chuyện phiếm", () => {
    expect(
      fmt("Alo alo nghe rõ không ok hôm nay cho bà kia mượn 500.000đ"),
    ).toEqual([]);

    expect(fmt("mua nước mắm với nửa ký cà chua rồi thêm cà chua nữa")).toEqual(
      ["DRY_GOODS:Nước mắm", "MATCHED:Cà chua"],
    );
  });

  it("16. Các ca biên từ Claude Swarm QA: 'hai cần tây', 'sữa không đường', 'cá hồi nãy', vay 1 triệu 2 giữa câu", () => {
    expect(fmt("mua hai bó cần tây với hai hộp sữa không đường")).toEqual([
      "MATCHED:Cần tây",
      "MATCHED:Sữa tươi",
    ]);
    expect(
      fmt(
        "nửa ký thịt bò cho chị hai vay 1 triệu 2 xong mua hai hộp sữa chua với vỉ trứng",
      ),
    ).toEqual(["MATCHED:Thịt bò", "MATCHED:Sữa chua", "MATCHED:Trứng gà"]);
    expect(fmt("mua cá hồi nãy ở ngoài chợ")).toEqual(["MATCHED:Cá"]);
  });
});
