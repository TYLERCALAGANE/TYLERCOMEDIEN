import { encodeBase64 } from "./contribution-github.mjs";

const encoder = new TextEncoder();
const context = encoder.encode("TYLERCALAGANE/TYLERCOMEDIEN:édition:v1");
const iterations = 600000;
const unbase64 = value => Uint8Array.from(atob(value), char => char.charCodeAt(0));

async function keyFor(code, salt) {
  const material = await crypto.subtle.importKey("raw", encoder.encode(code), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    material, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export function codeAleatoire() {
  const raw = encodeBase64(crypto.getRandomValues(new Uint8Array(24)));
  return raw.replaceAll("+", "-").replaceAll("/", "_");
}

export async function chiffrerAcces(token, code) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cryptoKey = await keyFor(code, salt);
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: context },
    cryptoKey, encoder.encode(token));
  return { version: 1, salt: encodeBase64(salt), iv: encodeBase64(iv), data: encodeBase64(new Uint8Array(data)) };
}

export async function ouvrirAcces(config, code) {
  if (config?.version !== 1 || typeof config.data !== "string" || config.data.length > 1024 ||
    !/^[A-Za-z0-9_-]{32}$/.test(code)) throw new Error("Code d’accès incorrect.");
  try {
    const salt = unbase64(config.salt);
    const iv = unbase64(config.iv);
    if (salt.length !== 16 || iv.length !== 12) throw new Error();
    const cryptoKey = await keyFor(code, salt);
    const data = await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData: context },
      cryptoKey, unbase64(config.data));
    const token = new TextDecoder().decode(data);
    if (!/^github_pat_[A-Za-z0-9_]{20,}$/.test(token)) throw new Error();
    return token;
  } catch {
    throw new Error("Code d’accès incorrect.");
  }
}
