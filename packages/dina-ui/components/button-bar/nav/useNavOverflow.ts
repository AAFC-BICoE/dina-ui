import { useLayoutEffect, useRef, useState } from "react";

/**
 * Reports when the wide navbar's items don't fit, so it can use the hamburger menu instead.
 * A fixed breakpoint can't do this: the needed width depends on the language, role and app name.
 */
export function useNavOverflow(locale: string) {
  const ref = useRef<HTMLDivElement>(null);
  const neededWidth = useRef(0);
  const [overflows, setOverflows] = useState(false);

  // The menu text changed, so measure the wide layout again:
  useLayoutEffect(() => setOverflows(false), [locale]);

  // Runs after every render, because the items can change (e.g. once the user's roles load).
  useLayoutEffect(() => {
    const bar = ref.current;
    if (!bar || typeof ResizeObserver === "undefined") {
      return;
    }

    function measure() {
      const lastItem = bar?.querySelector(".navbar-collapse")?.lastElementChild;
      if (!bar || !lastItem) {
        return;
      }
      if (overflows) {
        if (bar.clientWidth >= neededWidth.current) {
          setOverflows(false);
        }
        return;
      }
      const needed = Math.floor(
        lastItem.getBoundingClientRect().right -
          bar.getBoundingClientRect().left +
          parseFloat(getComputedStyle(bar).paddingRight)
      );
      if (needed > bar.clientWidth) {
        neededWidth.current = needed;
        setOverflows(true);
      }
    }

    measure();
    // Also catches width changes without a window resize, like a scrollbar appearing:
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    return () => observer.disconnect();
  });

  return { ref, overflows };
}
