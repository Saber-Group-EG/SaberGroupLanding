// A job salary in its own currency: "EGP 15,000" / "١٥٬٠٠٠ EGP".
// Jobs saved before currencies existed have none and are EGP.
export function formatSalary(amount, currency, isArabic) {
  const code = /^[A-Za-z]{3}$/.test(currency || '') ? currency.toUpperCase() : 'EGP';
  try {
    return new Intl.NumberFormat(isArabic ? 'ar-EG' : 'en-US', {
      style: 'currency',
      currency: code,
      currencyDisplay: 'code',
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${Number(amount).toLocaleString()} ${code}`;
  }
}
