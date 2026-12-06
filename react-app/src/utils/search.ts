export function normalizeSearchText(value: string): string {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\\u064B-\\u065F\\u0670]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\\u0600-\\u06FFa-z0-9\\s]/g, " ")
    .replace(/\\s+/g, " ")
    .trim();
}
