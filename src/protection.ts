const encode = new TextEncoder();
function base64(bytes: Uint8Array) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 8192)
    s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}
function bytes(s: string, n?: number) {
  if (typeof s !== "string") throw Error("Formato inválido");
  const b = Uint8Array.from(atob(s), (x) => x.charCodeAt(0));
  if ((n && b.length !== n) || base64(b) !== s) throw Error("Formato inválido");
  return b;
}
const fresh = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const rounds = 600000;
async function derive(
  secret: string,
  salt: Uint8Array<ArrayBuffer>,
  usage: "deriveBits" | "deriveKey",
) {
  const material = await crypto.subtle.importKey(
    "raw",
    encode.encode(secret),
    "PBKDF2",
    false,
    [usage],
  );
  return {
    material,
    params: { name: "PBKDF2", hash: "SHA-256", iterations: rounds, salt },
  };
}
async function key(password: string, salt: Uint8Array<ArrayBuffer>) {
  const { material, params } = await derive(password, salt, "deriveKey");
  return crypto.subtle.deriveKey(
    params,
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
const format = "mi-saldo-cifrado";
export function isEncrypted(raw: string) {
  return JSON.parse(raw)?.format === format;
}
export async function seal(raw: string, password: string) {
  if (password.trim().length < 12) throw Error("Usa al menos 12 caracteres.");
  const salt = fresh(16),
    iv = fresh(12);
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await key(password, salt),
    encode.encode(raw),
  );
  return JSON.stringify({
    format,
    version: 1,
    salt: base64(salt),
    iv: base64(iv),
    cipher: base64(new Uint8Array(cipher)),
  });
}
export async function unseal(raw: string, password: string) {
  try {
    const box = JSON.parse(raw);
    if (
      box.format !== format ||
      box.version !== 1 ||
      Object.keys(box).length !== 5
    )
      throw Error();
    const iv = bytes(box.iv, 12),
      salt = bytes(box.salt, 16),
      cipher = bytes(box.cipher);
    const result = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      await key(password, salt),
      cipher,
    );
    return new TextDecoder("utf-8", { fatal: true }).decode(result);
  } catch {
    throw Error(
      "Contraseña incorrecta o respaldo dañado. Tus datos se conservan.",
    );
  }
}
export async function verifier(pin: string, salt = base64(fresh(16))) {
  if (!/^\d{6}$/.test(pin)) throw Error("El PIN debe tener seis dígitos.");
  const { material, params } = await derive(pin, bytes(salt, 16), "deriveBits");
  return {
    salt,
    hash: base64(
      new Uint8Array(await crypto.subtle.deriveBits(params, material, 256)),
    ),
  };
}
export type Privacy = {
  hide: boolean;
  pin?: { salt: string; hash: string };
  attempts: number;
  until: number;
};
export const initialPrivacy: Privacy = { hide: false, attempts: 0, until: 0 };
export function retry(p: Privacy, ok: boolean, now: number): Privacy {
  const attempts = ok ? 0 : p.attempts + 1;
  return {
    ...p,
    attempts,
    until:
      attempts < 5 ? 0 : now + Math.min(300000, 30000 * 2 ** (attempts - 5)),
  };
}
