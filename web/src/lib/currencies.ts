const COMMON = ["INR", "USD", "EUR", "GBP", "AED", "SGD", "AUD", "CAD", "JPY"];

const REGIONS: Record<string, string> = {
  AE: "AED",
  AU: "AUD",
  BD: "BDT",
  CA: "CAD",
  CH: "CHF",
  GB: "GBP",
  ID: "IDR",
  IN: "INR",
  JP: "JPY",
  LK: "LKR",
  MY: "MYR",
  NP: "NPR",
  NZ: "NZD",
  PK: "PKR",
  SA: "SAR",
  SG: "SGD",
  TH: "THB",
  US: "USD",
};
const EURO = "AT BE CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK".split(" ");

/** Every currency this browser knows, with the usual ones first. */
export const listCurrencies = () => {
  const names = new Intl.DisplayNames(undefined, { type: "currency" });
  const label = (code: string) => `${code} · ${names.of(code)}`;
  const others = Intl.supportedValuesOf("currency").filter((code) => !COMMON.includes(code));
  return {
    common: COMMON.map((code) => ({ code, label: label(code) })),
    others: others.map((code) => ({ code, label: label(code) })),
  };
};

/** A first guess from the device's language settings. */
export const guessCurrency = () => {
  const region = new Intl.Locale(navigator.language).maximize().region ?? "";
  return REGIONS[region] ?? (EURO.includes(region) ? "EUR" : "USD");
};
