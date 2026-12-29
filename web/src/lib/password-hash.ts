/**
 * Password hashing for Cloudflare Workers. Better Auth's default (scrypt) runs
 * in JavaScript and blows the free plan's CPU budget; PBKDF2 runs natively in
 * WebCrypto. Workers rejects more than 100,000 iterations, so that is the cap.
 * The format is self-describing, so the work factor can change later without
 * invalidating stored hashes: pbkdf2-sha256$<iterations>$<salt b64>$<hash b64>
 */
const ALGORITHM = "pbkdf2-sha256";
export const MAX_ITERATIONS = 100_000;
const SALT_BYTES = 16;
const HASH_BITS = 256;

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCodePoint(...bytes));

const fromBase64 = (text: string) =>
  Uint8Array.from(atob(text), (char) => char.codePointAt(0) ?? 0);

const derive = async (password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) => {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { hash: "SHA-256", iterations, name: "PBKDF2", salt },
    key,
    HASH_BITS,
  );
  return new Uint8Array(bits);
};

/** Compares every byte so the time taken doesn't reveal where a mismatch is. */
const sameBytes = (a: Uint8Array, b: Uint8Array) => {
  if (a.length !== b.length) {
    return false;
  }
  let mismatches = 0;
  for (const [index, byte] of a.entries()) {
    mismatches += byte === b[index] ? 0 : 1;
  }
  return mismatches === 0;
};

export const hashPassword = async (
  password: string,
  iterations = MAX_ITERATIONS,
): Promise<string> => {
  if (!Number.isInteger(iterations) || iterations < 1 || iterations > MAX_ITERATIONS) {
    throw new Error(`iterations must be between 1 and ${MAX_ITERATIONS}`);
  }
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const hash = await derive(password, salt, iterations);
  return `${ALGORITHM}$${iterations}$${toBase64(salt)}$${toBase64(hash)}`;
};

export const verifyPassword = async ({
  hash,
  password,
}: {
  hash: string;
  password: string;
}): Promise<boolean> => {
  const [algorithm, rawIterations, rawSalt, rawHash] = hash.split("$");
  const iterations = Number(rawIterations);
  if (
    algorithm !== ALGORITHM ||
    !rawSalt ||
    !rawHash ||
    !Number.isInteger(iterations) ||
    iterations < 1 ||
    iterations > MAX_ITERATIONS
  ) {
    return false;
  }
  try {
    const salt = fromBase64(rawSalt);
    const expected = fromBase64(rawHash);
    return sameBytes(await derive(password, salt, iterations), expected);
  } catch {
    // Not valid base64: treat as a hash we didn't create.
    return false;
  }
};
