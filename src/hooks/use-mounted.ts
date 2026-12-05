import { useEffect, useState } from "react";

/**
 * Returns true once the component has mounted on the client.
 * Useful for avoiding hydration mismatches with SSR.
 */
export function useMounted(): boolean {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true); // sync mount event into React state
  }, []);

  return mounted;
}
