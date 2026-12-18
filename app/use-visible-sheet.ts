import { useLayoutEffect, type RefObject } from "react";

// Mobile browsers can shrink just the visual viewport for an on-screen keyboard.
// Keep the native dialog in view without counteracting pinch zoom or panning.
export function useVisibleSheet(ref: RefObject<HTMLDialogElement | null>) {
  useLayoutEffect(() => {
    const sheet = ref.current;
    const viewport = window.visualViewport;
    if (!viewport || !sheet) return;
    function adjust() {
      if (!viewport || !sheet) return;
      const keyboard =
        viewport.scale === 1 && window.innerHeight - viewport.height > 70;
      if (!keyboard) {
        sheet.style.removeProperty("--sheet-height");
        sheet.style.removeProperty("bottom");
        sheet.style.removeProperty("top");
        return;
      }
      sheet.style.setProperty("--sheet-height", viewport.height + "px");
      sheet.style.top = viewport.offsetTop + "px";
      sheet.style.bottom =
        Math.max(0, window.innerHeight - viewport.offsetTop - viewport.height) +
        "px";
      const field = document.activeElement;
      if (field instanceof HTMLInputElement && sheet.contains(field)) {
        field.scrollIntoView?.({ block: "nearest" });
      }
    }
    adjust();
    viewport.addEventListener("resize", adjust);
    viewport.addEventListener("scroll", adjust);
    return () => {
      viewport.removeEventListener("resize", adjust);
      viewport.removeEventListener("scroll", adjust);
    };
  }, [ref]);
}
