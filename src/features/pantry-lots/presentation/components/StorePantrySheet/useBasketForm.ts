import { useRef, useState } from "react";
import type { CreatePantryLotBatchResponse } from "@trinhquocthinh/contracts";
import type { PantryLotsApi } from "../../../application/pantryLotsPort";
import { useStorePantryBasket } from "../../../application/useStorePantryBasket";
import {
  parsePantryText,
  type ParsedPantryItem,
} from "../../../domain/parsePantryText";
import {
  addParsedItems,
  chooseCategory,
  getLineStatus,
  renameLine,
  updateLine,
  type AddResult,
  type PantryBasket,
} from "../../../domain/pantryBasket";

function addNotice(result: AddResult) {
  return [
    ...result.duplicateLabels.map((label) => `${label} đã có trong tủ lạnh`),
    ...result.dryGoodsLabels.map(
      (label) =>
        `${label.charAt(0).toLocaleUpperCase("vi")}${label.slice(1)} là đồ khô nên không cần theo dõi trong tủ.`,
    ),
    ...(result.notAddedCount
      ? [`Tủ lạnh đã đầy, còn ${result.notAddedCount} món chưa thêm`]
      : []),
  ].join(" ");
}

export function useBasketForm(
  api: PantryLotsApi,
  onStored: (result: CreatePantryLotBatchResponse) => void,
) {
  const store = useStorePantryBasket(api);
  const draft = useBasketDraft(store.resetError);
  const { basket, text, inputRef, addText } = draft;
  const unresolved = basket.filter((line) => getLineStatus(line) !== "READY");
  const submit = async () => {
    if (store.isSubmitting) return;
    if (text.trim()) {
      addText();
      return;
    }
    const first = unresolved[0];
    if (first) {
      const row = document.getElementById(`basket-${first.id}`);
      row?.scrollIntoView?.({ block: "nearest" });
      row?.focus();
      return;
    }
    if (!basket.length) {
      inputRef.current?.focus();
      return;
    }
    const result = await store.submitBasket(basket);
    if (result) {
      draft.reset();
      onStored(result);
    }
  };
  return { ...draft, store, unresolved, submit };
}

function useBasketDraft(resetError: () => void) {
  const [basket, setBasket] = useState<PantryBasket>([]);
  const [text, setText] = useState("");
  const [notice, setNotice] = useState({ id: 0, text: "" });
  const [confirmClose, setConfirmClose] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const accept = (result: AddResult) => {
    setBasket(result.basket);
    resetError();
    setNotice((prev) => ({ id: prev.id + 1, text: addNotice(result) }));
  };
  const addParsed = (items: readonly ParsedPantryItem[]) => {
    if (items.length === 0) return;
    accept(addParsedItems(basket, [...items], () => crypto.randomUUID()));
  };
  const addText = () => {
    if (!text.trim()) return;
    addParsed(parsePantryText(text));
    setText("");
    inputRef.current?.focus();
  };
  const changeBasket = (next: PantryBasket) => {
    setBasket(next);
    resetError();
  };
  const actions = (id: string) => lineActions(basket, id, changeBasket);

  return {
    basket,
    text,
    notice,
    inputRef,
    confirmClose,
    setConfirmClose,
    accept,
    addParsed,
    addText,
    actions,
    changeBasket,
    changeText: (value: string) => {
      setText(value);
      resetError();
    },
    reset: () => {
      setBasket([]);
      setText("");
      setConfirmClose(false);
      setNotice({ id: 0, text: "" });
      resetError();
    },
  };
}

function lineActions(
  basket: PantryBasket,
  id: string,
  changeBasket: (next: PantryBasket) => void,
) {
  return {
    rename: (label: string) => {
      const result = renameLine(basket, id, label);
      changeBasket(result.basket);
      return result.error === "EMPTY"
        ? "Tên món không được để trống"
        : result.error === "DUPLICATE"
          ? "Tên món đã có trong tủ lạnh"
          : null;
    },
    category: (code: Parameters<typeof chooseCategory>[2]) =>
      changeBasket(chooseCategory(basket, id, code)),
    update: (patch: Parameters<typeof updateLine>[2]) =>
      changeBasket(updateLine(basket, id, patch)),
  };
}
