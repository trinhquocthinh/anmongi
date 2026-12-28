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
export function CategoryPicker({
  selected,
  disabled,
  onSelect,
}: {
  selected: Category | null;
  disabled: boolean;
  onSelect: (code: Category) => void;
}) {
  return (
    <div
      className={styles.categoryGrid}
      role="group"
      aria-label="Loại thực phẩm"
    >
      {CATEGORY_OPTIONS.map((option) => (
        <button
          type="button"
          key={option.code}
          aria-pressed={selected === option.code}
          disabled={disabled}
          onClick={() => onSelect(option.code)}
        >
          <img
            src={getIngredientIconSrc(null, option.code)}
            width={44}
            height={44}
            alt=""
          />
          <span>{option.label}</span>
        </button>
      ))}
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
  return (
    <section aria-label="Chọn món từ danh mục" className={styles.picker}>
      <CategoryPicker
        selected={category}
        disabled={disabled}
        onSelect={setCategory}
      />
      <div
        className={styles.productGrid}
        role="group"
        aria-label="Món thường cất"
      >
        {pantryProducts
          .filter((p) => p.common && p.categoryCode === category)
          .map((product) => (
            <button
              type="button"
              key={product.code}
              disabled={disabled}
              aria-pressed={isProductSelected(basket, product.code)}
              onClick={() => onToggle(product)}
            >
              <img
                src={getIngredientIconSrc(
                  product.ingredientId,
                  product.categoryCode,
                  product.name,
                )}
                width={36}
                height={36}
                alt=""
              />
              <span>{product.name}</span>
            </button>
          ))}
      </div>
    </section>
  );
}
