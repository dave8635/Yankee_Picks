/**
 * Convex functions report user-facing problems with `ConvexError`.
 * The message arrives on `error.data`. Anything else is unexpected.
 */
export function errorText(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = (error as { data?: unknown }).data;
    if (typeof data === 'string' && data.trim()) return data;
  }
  return fallback;
}
