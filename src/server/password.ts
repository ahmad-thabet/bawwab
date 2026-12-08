import { randomBytes } from "node:crypto";

import { argon2id, argon2Verify } from "hash-wasm";

// OWASP-recommended argon2id parameters (plan section 11).
export async function hashPassword(password: string): Promise<string> {
  return argon2id({
    password,
    salt: randomBytes(16),
    parallelism: 1,
    memorySize: 19456,
    iterations: 2,
    hashLength: 32,
    outputType: "encoded",
  });
}

export async function verifyPassword(input: {
  password: string;
  hash: string;
}): Promise<boolean> {
  try {
    return await argon2Verify({ password: input.password, hash: input.hash });
  } catch {
    return false;
  }
}
