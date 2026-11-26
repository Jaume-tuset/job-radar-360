import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { decryptToken, encryptToken } from "../youtube";

const newKey = () => randomBytes(32).toString("base64");

test("el token cifrado vuelve a leerse igual y no contiene el texto original", () => {
  process.env.TOKEN_ENCRYPTION_KEY = newKey();
  const enc = encryptToken("1//refresh-token-de-prueba");
  assert.ok(!enc.includes("refresh-token"));
  assert.equal(decryptToken(enc), "1//refresh-token-de-prueba");
});

test("un token alterado o cifrado con otra clave no se descifra", () => {
  process.env.TOKEN_ENCRYPTION_KEY = newKey();
  const enc = encryptToken("secreto");
  const tampered = enc.slice(0, -2) + (enc.endsWith("AA") ? "BB" : "AA");
  assert.throws(() => decryptToken(tampered));
  process.env.TOKEN_ENCRYPTION_KEY = newKey();
  assert.throws(() => decryptToken(enc));
});
