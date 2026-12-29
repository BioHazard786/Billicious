/** India's payment IDs, such as "sara@okaxis". For `pattern` on a text box too. */
export const UPI_PATTERN = "[a-zA-Z0-9._\\-]{2,256}@[a-zA-Z][a-zA-Z0-9]{1,63}";

export const isUpiId = (text: string) => new RegExp(`^${UPI_PATTERN}$`).test(text);

/** Opens a UPI app with everything filled in. `amount` is in paise. */
export const upiLink = ({ amount, id, name }: { amount: number; id: string; name: string }) =>
  // Not URLSearchParams: it writes spaces as "+", which some UPI apps then show.
  `upi://pay?pa=${id}&pn=${encodeURIComponent(name)}&am=${(amount / 100).toFixed(2)}&cu=INR&tn=Billicious`;
