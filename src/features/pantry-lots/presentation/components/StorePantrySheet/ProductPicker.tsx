import { useState } from "react";
import { getIngredientIconSrc } from "../../../../../shared/constants/ingredientIcons";
import { CATEGORY_OPTIONS } from "../../../domain/pantryLabels";
import { pantryProducts } from "../../../domain/pantryVocabulary";
import {
  isProductSelected,
  type PantryBasket,
  type PantryBasketLine,
} from "../../../domain/pantryBasket";
import styles from "./StorePantrySheet.module.css";

type Product = NonNullable<PantryBasketLine["product"]>;
type Category = NonNullable<PantryBasketLine["categoryCode"]>;

const SHORT_CATEGORY_LABELS: Readonly<Record<Category, string>> = {
  RAW_MEAT_SEAFOOD: "Thịt, cá, hải sản",
  FROZEN_PORTION: "Cấp đông sẵn",
  LEAFY_VEG_TOFU: "Rau lá, nấm, đậu",
  HARDY_VEG_FRUIT: "Củ quả",
  EGGS_DAIRY_CHILLED: "Trứng, sữa, giò",
  FRESH_HERB_CONDIMENT: "Gia vị tươi",
};

function isMobileViewport() {
  return (
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(max-width: 1023px)")?.matches)
  );
}

export function CategoryPicker({
  selected,
  disabled,
  basket,
  variant = "pills",
  onSelect,
}: {
  selected: Category | null;
  disabled: boolean;
  basket?: PantryBasket;
  variant?: "pills" | "compact";
  onSelect: (code: Category) => void;
}) {
  const isCompact = variant === "compact";
  return (
    <div
      className={isCompact ? styles.categoryCompact : styles.categoryRail}
      role="group"
      aria-label="Loại thực phẩm"
    >
      {CATEGORY_OPTIONS.map((option) => {
        const count = basket
          ? basket.filter((line) => line.categoryCode === option.code).length
          : 0;
        return (
          <button
            type="button"
            key={option.code}
            title={option.label}
            aria-pressed={selected === option.code}
            disabled={disabled}
            className={isCompact ? styles.catChip : styles.catPill}
            onClick={() => onSelect(option.code)}
          >
            <img
              src={getIngredientIconSrc(null, option.code)}
              width={isCompact ? 20 : 24}
              height={isCompact ? 20 : 24}
              alt=""
            />
            <span>{SHORT_CATEGORY_LABELS[option.code]}</span>{" "}
            {count > 0 ? (
              <span className={styles.catCount}>{count}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

function ProductCardButton({
  product,
  pressed,
  disabled,
  onToggle,
}: {
  product: Product;
  pressed: boolean;
  disabled: boolean;
  onToggle: (product: Product) => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={pressed}
      className={styles.productCard}
      onClick={() => onToggle(product)}
    >
      <img
        src={getIngredientIconSrc(
          product.ingredientId,
          product.categoryCode,
          product.name,
          { productCode: product.code },
        )}
        width={38}
        height={38}
        alt=""
      />
      <span>{product.name}</span>
      {pressed ? (
        <span className={styles.selectedMark} aria-hidden="true">
          ✓
        </span>
      ) : null}
    </button>
  );
}

function PickerHeader({
  expanded,
  count,
  onCollapse,
}: {
  expanded: boolean;
  count: number;
  onCollapse: () => void;
}) {
  return (
    <div className={styles.sectionHeader}>
      <span className={styles.sectionTitle}>Chọn nhanh từ danh mục</span>
      {expanded ? (
        <button
          type="button"
          className={styles.collapseToggle}
          onClick={onCollapse}
        >
          Thu gọn ▴
        </button>
      ) : (
        <span className={styles.mobileOpenHint}>Chạm nhóm để mở</span>
      )}
      <span className={styles.desktopMeta}>{count} món</span>
    </div>
  );
}

export function ProductPicker({
  basket,
  disabled,
  onToggle,
}: {
  basket: PantryBasket;
  disabled: boolean;
  onToggle: (product: Product) => void;
}) {
  const [category, setCategory] = useState<Category>("RAW_MEAT_SEAFOOD");
  const [mobileExpanded, setMobileExpanded] = useState(
    () => !isMobileViewport(),
  );
  const products = pantryProducts.filter(
    (p) => p.common && p.categoryCode === category,
  );

  const handleSelectCategory = (code: Category) => {
    if (isMobileViewport()) {
      if (mobileExpanded && code === category) {
        setMobileExpanded(false);
        return;
      }
      setMobileExpanded(true);
    }
    setCategory(code);
  };

  return (
    <section aria-label="Chọn món từ danh mục" className={styles.picker}>
      <PickerHeader
        expanded={mobileExpanded}
        count={products.length}
        onCollapse={() => setMobileExpanded(false)}
      />
      <CategoryPicker
        selected={mobileExpanded || !isMobileViewport() ? category : null}
        disabled={disabled}
        basket={basket}
        variant="pills"
        onSelect={handleSelectCategory}
      />
      <div
        data-expanded={mobileExpanded ? "true" : "false"}
        className={styles.productGrid}
        role="group"
        aria-label="Món thường cất"
      >
        {products.map((product) => (
          <ProductCardButton
            key={product.code}
            product={product}
            pressed={isProductSelected(basket, product.code)}
            disabled={disabled}
            onToggle={onToggle}
          />
        ))}
      </div>
    </section>
  );
}
