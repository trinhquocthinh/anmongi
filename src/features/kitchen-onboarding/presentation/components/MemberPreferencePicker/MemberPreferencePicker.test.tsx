import type {
  IngredientDto,
  MemberPreferenceDto,
} from "@trinhquocthinh/contracts";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MemberPreferencePicker } from "./index";

const DISCLAIMER =
  "Mục 'không ăn' thể hiện sở thích ăn uống. Nếu trong nhà có người dị ứng thực phẩm, người nấu vẫn phải tự kiểm tra từng món.";

const INGREDIENTS: IngredientDto[] = [
  { id: "ing_pork", name: "Thịt heo" },
  { id: "ing_shrimp", name: "Tôm" },
];

function makeMember(
  overrides: Partial<MemberPreferenceDto> = {},
): MemberPreferenceDto {
  return {
    memberId: "11111111-1111-4111-8111-111111111111",
    memberKind: "ACCOUNT",
    displayName: "Bà nội",
    prepTags: ["SOFT"],
    likedCookMethods: ["BRAISE"],
    likedIngredientIds: ["ing_pork"],
    dislikedIngredientIds: ["ing_shrimp"],
    updatedAt: null,
    ...overrides,
  };
}

describe("MemberPreferencePicker", () => {
  it("hiển thị heading tên thành viên, câu miễn trừ, chip aria-pressed, không có ô chữ tự do (BR-018)", async () => {
    const onTogglePrepTag = vi.fn();
    const onToggleCookMethod = vi.fn();
    const onToggleLiked = vi.fn();
    const onToggleDisliked = vi.fn();

    render(
      <MemberPreferencePicker
        member={makeMember()}
        ingredients={INGREDIENTS}
        isDisabled={false}
        onTogglePrepTag={onTogglePrepTag}
        onToggleCookMethod={onToggleCookMethod}
        onToggleLikedIngredient={onToggleLiked}
        onToggleDislikedIngredient={onToggleDisliked}
      />,
    );

    expect(screen.getByRole("heading", { name: "Bà nội" })).toBeInTheDocument();
    expect(screen.getByText(DISCLAIMER)).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();

    const softChip = screen.getByRole("button", { name: /Mềm/ });
    expect(softChip).toHaveAttribute("aria-pressed", "true");
    const mildChip = screen.getByRole("button", { name: /Nhạt/ });
    expect(mildChip).toHaveAttribute("aria-pressed", "false");

    const user = userEvent.setup();
    await user.click(mildChip);
    expect(onTogglePrepTag).toHaveBeenCalledWith(
      "11111111-1111-4111-8111-111111111111",
      "MILD",
    );

    const likedToggle = screen.getByRole("button", { name: /Thích \(1\)/ });
    const dislikedToggle = screen.getByRole("button", {
      name: /Không ăn \(1\)/,
    });
    expect(likedToggle).toHaveAttribute("aria-expanded", "false");
    expect(dislikedToggle).toHaveAttribute("aria-expanded", "false");

    await user.click(likedToggle);
    await user.click(dislikedToggle);
    expect(likedToggle).toHaveAttribute("aria-expanded", "true");
    expect(dislikedToggle).toHaveAttribute("aria-expanded", "true");

    const porkButtons = screen.getAllByRole("button", { name: /Thịt heo/ });
    expect(porkButtons[0]).toHaveAttribute("aria-pressed", "true");
    expect(porkButtons[1]).toBeDisabled();
  });

  it("chế độ chỉ đọc khóa các chip chọn nhưng vẫn mở được danh sách thu gọn và hiển thị lỗi kèm nút Tải lại", async () => {
    const onReload = vi.fn();
    render(
      <MemberPreferencePicker
        member={makeMember()}
        ingredients={INGREDIENTS}
        isDisabled={true}
        error={{ message: "Không tìm thấy.", canReload: true }}
        onTogglePrepTag={vi.fn()}
        onToggleCookMethod={vi.fn()}
        onToggleLikedIngredient={vi.fn()}
        onToggleDislikedIngredient={vi.fn()}
        onReload={onReload}
      />,
    );

    expect(screen.getByRole("button", { name: /Mềm/ })).toBeDisabled();
    const likedToggle = screen.getByRole("button", { name: /Thích \(1\)/ });
    expect(likedToggle).not.toBeDisabled();

    const user = userEvent.setup();
    await user.click(likedToggle);
    expect(likedToggle).toHaveAttribute("aria-expanded", "true");

    expect(screen.getByRole("alert")).toHaveTextContent("Không tìm thấy.");
    await user.click(screen.getByRole("button", { name: "Tải lại" }));
    expect(onReload).toHaveBeenCalledTimes(1);
  });
});
