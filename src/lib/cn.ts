/**
 * Menggabungkan nama class Tailwind secara ringkas dan aman tanpa dependensi tambahan.
 */
export function cn(...inputs: Array<string | false | null | undefined>): string {
  return inputs.filter(Boolean).join(" ");
}
