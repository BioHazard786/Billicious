/**
 * Reads what someone typed or pasted as whole units: "1,234.50" with 2 digits is 123450. The last
 * separator is the decimal one unless it can only be grouping. Null when it isn't a usable number.
 */
export const parseUnits = (text: string, digits: number) => {
  const clean = text.replaceAll(/[\s_'’]/g, "");
  if (!/^\d*(?:[.,]\d+)*[.,]?$/.test(clean) || !/\d/.test(clean)) return null;
  const at = Math.max(clean.lastIndexOf("."), clean.lastIndexOf(","));
  const tail = clean.slice(at + 1);
  const isDecimal =
    at >= 0 &&
    clean.indexOf(clean.charAt(at)) === at &&
    // "1,234" is a thousand in most places, "1.234" is not a price unless the currency has 3 digits.
    (tail.length <= Math.min(digits, 2) || (clean.charAt(at) === "." && tail.length <= digits));
  if (at >= 0 && !isDecimal && tail.length !== 3) return null;
  const whole = (isDecimal ? clean.slice(0, at) : clean).replaceAll(/[.,]/g, "");
  const units = Number(whole + (isDecimal ? tail : "").padEnd(digits, "0"));
  return units <= 1e13 ? units : null;
};

/** The reverse, for showing in an input: 123450 with 2 digits is "1234.50", and 1200 is "12". */
export const unitsToText = (units: number, digits: number) => {
  const text = String(units).padStart(digits + 1, "0");
  const fraction = text.slice(text.length - digits);
  return digits === 0 || /^0*$/.test(fraction)
    ? text.slice(0, text.length - digits)
    : `${text.slice(0, -digits)}.${fraction}`;
};
