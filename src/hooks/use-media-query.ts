import { useEffect, useState } from "react";

/**
 * Responds to a CSS media query string.
 * SSR-safe: initialises to false on the server.
 *
 * Note: The synchronous setState inside the effect is intentional —
 * we are reading initial state from window.matchMedia (an external system)
 * and syncing it into React state, which is the documented use case for effects.
 */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia(query);
    setMatches(mq.matches); // sync initial value from external API

    const handler = (e: MediaQueryListEvent) => setMatches(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [query]);

  return matches;
}
