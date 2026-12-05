import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Merges Tailwind CSS class names intelligently, resolving conflicts.
 * This is the canonical utility for conditional class composition in Treqlio.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
