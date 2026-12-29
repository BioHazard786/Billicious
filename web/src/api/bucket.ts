import { AwsClient } from "aws4fetch";

/** Where photos are kept. Private: people only reach them through the API. */
export interface Bucket {
  get: (key: string) => Promise<ReadableStream | null>;
  put: (key: string, bytes: ArrayBuffer) => Promise<void>;
  remove: (key: string) => Promise<void>;
}

const TYPE = "image/jpeg";

export const r2Bucket = (r2: R2Bucket): Bucket => ({
  get: async (key) => (await r2.get(key))?.body ?? null,
  put: async (key, bytes) =>
    void (await r2.put(key, bytes, { httpMetadata: { contentType: TYPE } })),
  remove: (key) => r2.delete(key),
});

interface S3 {
  /** Without the bucket: `https://<namespace>.compat.objectstorage.<region>.oci.customer-oci.com`. */
  endpoint: string;
  bucket: string;
  keyId: string;
  region: string;
  secret: string;
}

/** Any store that speaks S3: Oracle, AWS, Backblaze, MinIO. */
export const s3Bucket = ({ bucket, endpoint, keyId, region, secret }: S3): Bucket => {
  const client = new AwsClient({
    accessKeyId: keyId,
    region,
    retries: 2,
    secretAccessKey: secret,
    service: "s3",
  });
  const send = async (method: "DELETE" | "GET" | "PUT", key: string, body?: ArrayBuffer) => {
    const hash = await crypto.subtle.digest("SHA-256", body ?? new ArrayBuffer(0));
    const response = await client.fetch(`${endpoint.replace(/\/+$/, "")}/${bucket}/${key}`, {
      body,
      headers: {
        ...(body ? { "Content-Type": TYPE } : {}),
        // The real one. "UNSIGNED-PAYLOAD" is an option of AWS that not every other store offers.
        "X-Amz-Content-Sha256": new Uint8Array(hash).toHex(),
      },
      method,
      signal: AbortSignal.timeout(15_000),
    });
    if (response.ok || (response.status === 404 && method !== "PUT")) return response;
    // The answer says why, such as a wrong key or a clock that is off. It holds no secrets.
    throw new Error(`Photo store: ${response.status} ${(await response.text()).slice(0, 300)}`);
  };
  return {
    get: async (key) => {
      const response = await send("GET", key);
      return response.ok ? response.body : null;
    },
    put: async (key, bytes) => void (await send("PUT", key, bytes)),
    remove: async (key) => void (await send("DELETE", key)),
  };
};
