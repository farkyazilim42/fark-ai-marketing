/**
 * At-rest encryption for SQL credentials.
 *
 * Primary: Electron safeStorage
 *   - Windows: DPAPI (current user)
 *   - macOS: Keychain
 *   - Linux: Secret Service / libsecret when available
 *
 * Fallback (no OS keyring): AES-256-GCM with a machine-local key file under
 * userData. The key never leaves the machine; it is random 32 bytes created
 * once and chmod 0600 when the OS supports it.
 *
 * Config JSON stores only ciphertext blobs (`passwordEnc`, optionally
 * `userEnc`) — never plaintext password after Kaydet.
 */

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const os = require("os");
const { app, safeStorage } = require("electron");

const KEY_FILE = "bagci-siparis-local.key";
const ENC_VERSION = 1;

function keyPath() {
  return path.join(app.getPath("userData"), KEY_FILE);
}

function ensureLocalKey() {
  const file = keyPath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (fs.existsSync(file)) {
    const buf = fs.readFileSync(file);
    if (buf.length === 32) return buf;
  }
  const key = crypto.randomBytes(32);
  fs.writeFileSync(file, key, { mode: 0o600 });
  try {
    fs.chmodSync(file, 0o600);
  } catch {
    /* Windows may ignore mode */
  }
  return key;
}

function encryptWithLocalKey(plain) {
  const key = ensureLocalKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(String(plain), "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return {
    v: ENC_VERSION,
    m: "local",
    iv: iv.toString("base64"),
    tag: tag.toString("base64"),
    data: ciphertext.toString("base64"),
  };
}

function decryptWithLocalKey(blob) {
  const key = ensureLocalKey();
  const iv = Buffer.from(blob.iv, "base64");
  const tag = Buffer.from(blob.tag, "base64");
  const data = Buffer.from(blob.data, "base64");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString(
    "utf8",
  );
}

function encryptSecret(plain) {
  if (plain == null || String(plain).length === 0) return null;
  const text = String(plain);
  try {
    if (safeStorage.isEncryptionAvailable()) {
      const buf = safeStorage.encryptString(text);
      return {
        v: ENC_VERSION,
        m: "safeStorage",
        data: buf.toString("base64"),
      };
    }
  } catch {
    /* fall through */
  }
  return encryptWithLocalKey(text);
}

function decryptSecret(blob) {
  if (!blob) return "";
  if (typeof blob === "string") {
    // Legacy accidental string — treat as plaintext (migration)
    return blob;
  }
  if (blob.m === "safeStorage") {
    try {
      return safeStorage.decryptString(Buffer.from(blob.data, "base64"));
    } catch {
      return "";
    }
  }
  if (blob.m === "local") {
    try {
      return decryptWithLocalKey(blob);
    } catch {
      return "";
    }
  }
  return "";
}

function describeCrypto() {
  let mode = "local-key";
  try {
    if (safeStorage.isEncryptionAvailable()) mode = "safeStorage";
  } catch {
    /* ignore */
  }
  return {
    mode,
    platform: process.platform,
    hostname: os.hostname(),
    keyFile: mode === "local-key" ? keyPath() : null,
  };
}

module.exports = {
  encryptSecret,
  decryptSecret,
  describeCrypto,
};
