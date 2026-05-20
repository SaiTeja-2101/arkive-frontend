"use client";

import { useEffect, useState } from "react";

/* -------------------------------------------------------------------------- */
/* useIsMobile — true when the viewport matches `(max-width: breakpoint-1)`.   */
/*                                                                             */
/* Initial render returns `false` so server- and first-client output match;   */
/* the real value lands after mount via matchMedia. Re-renders on resize.     */
/* -------------------------------------------------------------------------- */

export function useIsMobile(breakpoint = 768): boolean {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const apply = () => setIsMobile(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [breakpoint]);

  return isMobile;
}
