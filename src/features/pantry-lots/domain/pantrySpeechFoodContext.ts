/**
 * Tiền tố tên món ăn giữ ĐÚNG DẤU (không bỏ dấu để tránh "gọi" -> "gỏi", "sót" -> "sốt").
 */
export const rawAccentedDishHeads = [
  "cháo",
  "sốt",
  "lẩu",
  "bún",
  "phở",
  "bánh",
  "súp",
  "gỏi",
  "nộm",
  "xôi",
  "cơm",
  "mì",
  "nem",
] as const;

/**
 * Từ chỉ cách chế biến thực sự tạo thành món bán sẵn ("gà rán", "tôm khô", "vịt quay"),
 * không gộp ý định nấu tại nhà ("thịt ba chỉ kho tàu", "rau muống luộc").
 */
export const rawRetailCookedWords = [
  "khô",
  "sấy",
  "rán",
  "chiên",
  "quay",
] as const;

export const rawNegationPhrases = [
  "không mua",
  "chưa mua",
  "quên mua",
  "khỏi mua",
  "đừng mua",
  "hông mua",
  "chả mua",
  "không lấy",
  "chưa lấy",
  "đừng lấy",
  "khỏi lấy",
  "quên lấy",
  "không có",
  "chưa có",
  "không bán",
  "bán hết",
  "không cần",
  "nhà còn",
  "tủ còn",
  "chợ hết",
] as const;

export const rawSelfRepairPhrases = [
  "à không",
  "ý lộn",
  "không phải",
  "nhầm",
  "lộn",
] as const;

export const rawContrastiveBreakers = [
  "mà",
  "nhưng",
  "nên",
  "chỉ",
  "rồi",
] as const;

export const rawClauseBreakers = [
  "và",
  "với",
  "rồi",
  "thêm",
  "còn",
  "xong",
  "nhưng",
  "mà",
  "vì",
  "nên",
  "cho",
  "để",
] as const;

export const rawShoppingCues = [
  "mua",
  "lấy",
  "thêm",
  "và",
  "với",
  "còn",
  "gồm",
] as const;

/**
 * Các từ 1 âm tiết đồng âm đời thường (giá rẻ, trên đường, tiêu tiền, chả có, có bầu, đau tim...)
 * chỉ khớp ở chế độ voice khi có số lượng hoặc ngữ cảnh mua hàng và không nằm trong cụm đời thường.
 */
export const rawContextRequiredSingleTerms = [
  "giá",
  "đường",
  "tiêu",
  "chả",
  "bầu",
  "tim",
  "lòng",
  "gan",
  "bom",
  "đậu",
  "bia",
] as const;

export const rawNonFoodCollocations = [
  "giá rẻ",
  "giá đắt",
  "giá mắc",
  "giá cao",
  "giá nhiêu",
  "giảm giá",
  "trên đường",
  "ngoài đường",
  "chỉ đường",
  "ra đường",
  "tiêu hết",
  "tiêu tiền",
  "có bầu",
  "bà bầu",
  "đau tim",
  "hài lòng",
  "trong lòng",
  "vui lòng",
  "chả có",
  "chả mua",
  "chả biết",
  "chả thấy",
  "đậu xe",
  "màu cam",
  "bom hàng",
  "cá cược",
] as const;

/**
 * Các từ có dấu đời thường KHÔNG được phép bỏ dấu để biến thành món ăn 2 từ
 * (vd: "bà chỉ" != "ba chỉ", "cả hộp" != "cá hộp", "đủ đủ" != "đu đủ").
 */
export const rawBlockedPlainFirstWords = [
  "bà",
  "cả",
  "đủ",
  "cò",
  "mà",
] as const;
