export function normalizeIraqiPhone(value: string): string {
  let digits = String(value || "")
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[^0-9]/g, "");

  if (digits.startsWith("00964")) digits = "0" + digits.slice(5);
  else if (digits.startsWith("964")) digits = "0" + digits.slice(3);
  if (/^7[0-9]{9}$/.test(digits)) digits = "0" + digits;
  return digits;
}
