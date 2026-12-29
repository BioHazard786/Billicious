/** Makes the pair of keys that notifications are signed with. Run once: new keys mean everyone has to switch them on again. */
const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
  "sign",
  "verify",
]);
const publicKey = await crypto.subtle.exportKey("raw", pair.publicKey);
const { d } = await crypto.subtle.exportKey("jwk", pair.privateKey);
console.log(`VAPID_PUBLIC_KEY=${Buffer.from(publicKey).toString("base64url")}`);
console.log(`VAPID_PRIVATE_KEY=${d}`);

export {};
