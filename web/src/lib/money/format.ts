/** How many decimal places a currency uses: JPY 0, INR 2, KWD 3. */
export const currencyDigits = (currency: string) =>
  new Intl.NumberFormat("en", { currency, style: "currency" }).resolvedOptions()
    .maximumFractionDigits ?? 2;

/** Formats whole minor units (paise, cents) for the reader's locale, leaving out empty decimals. */
export const formatMoney = (minor: number, currency: string, locale?: string) =>
  new Intl.NumberFormat(locale, {
    currency,
    currencyDisplay: "narrowSymbol",
    style: "currency",
    trailingZeroDisplay: "stripIfInteger",
  }).format(minor / 10 ** currencyDigits(currency));
