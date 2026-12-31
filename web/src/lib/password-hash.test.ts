import { describe, expect, it } from "bun:test";

import { hashPassword, verifyPassword } from "@/lib/password-hash";

describe("password hashing", () => {
  it("verifies the right password", async () => {
    const hash = await hashPassword("correct horse battery");
    await expect(verifyPassword({ hash, password: "correct horse battery" })).resolves.toBeTruthy();
  });

  it("rejects a wrong password", async () => {
    const hash = await hashPassword("correct horse battery");
    await expect(verifyPassword({ hash, password: "wrong" })).resolves.toBeFalsy();
  });

  it("salts every hash", async () => {
    const [a, b] = await Promise.all([hashPassword("same"), hashPassword("same")]);
    expect(a).not.toStrictEqual(b);
  });

  it("reads the work factor from the stored hash", async () => {
    const hash = await hashPassword("pw", 1000);
    expect(hash.startsWith("pbkdf2-sha256$1000$")).toBeTruthy();
    await expect(verifyPassword({ hash, password: "pw" })).resolves.toBeTruthy();
  });

  it("rejects malformed or foreign hashes without throwing", async () => {
    await expect(verifyPassword({ hash: "", password: "x" })).resolves.toBeFalsy();
    await expect(verifyPassword({ hash: "salt:scrypthex", password: "x" })).resolves.toBeFalsy();
    await expect(
      verifyPassword({ hash: "pbkdf2-sha256$abc$!!$??", password: "x" }),
    ).resolves.toBeFalsy();
  });

  it("refuses work factors above the Workers limit", async () => {
    await expect(hashPassword("pw", 100_001)).rejects.toThrow(/iterations/u);
  });
});
