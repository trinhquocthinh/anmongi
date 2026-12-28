import { useEffect, useRef, type RefObject } from "react";

export function focusQueueHeading(
  heading: RefObject<HTMLHeadingElement | null>,
  tray: RefObject<HTMLButtonElement | null>,
) {
  heading.current?.focus();
  if (document.activeElement !== heading.current) tray.current?.focus();
}

export function useQueueFocus(
  isOpen: boolean,
  heading: RefObject<HTMLHeadingElement | null>,
  tray: RefObject<HTMLButtonElement | null>,
) {
  const wasOpen = useRef(false);
  useEffect(() => {
    if (isOpen) heading.current?.focus();
    else if (wasOpen.current) tray.current?.focus();
    wasOpen.current = isOpen;
  }, [isOpen, heading, tray]);
}
