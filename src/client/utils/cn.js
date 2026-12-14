import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

// Combina classes CSS resolvendo conflitos do Tailwind
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
