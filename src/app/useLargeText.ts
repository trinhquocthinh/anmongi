import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "anmongi.largeText";
const TEXT_SIZE_ATTR = "data-text-size";

function readStoredLargeText(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeStoredLargeText(enabled: boolean): void {
  try {
    if (enabled) {
      window.localStorage.setItem(STORAGE_KEY, "1");
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Bỏ qua khi trình duyệt chặn bộ nhớ cục bộ.
  }
}

function syncDocumentAttribute(enabled: boolean): void {
  if (enabled) {
    document.documentElement.setAttribute(TEXT_SIZE_ATTR, "large");
  } else {
    document.documentElement.removeAttribute(TEXT_SIZE_ATTR);
  }
}

export function applyInitialLargeText(): void {
  syncDocumentAttribute(readStoredLargeText());
}

export function useLargeText(): {
  isLargeText: boolean;
  toggleLargeText: () => void;
} {
  const [isLargeText, setIsLargeText] = useState<boolean>(readStoredLargeText);

  useEffect(() => {
    syncDocumentAttribute(isLargeText);
  }, [isLargeText]);

  const toggleLargeText = useCallback(() => {
    const next = !isLargeText;
    writeStoredLargeText(next);
    setIsLargeText(next);
  }, [isLargeText]);

  return { isLargeText, toggleLargeText };
}
