import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdirSync, writeFileSync, readFileSync, unlinkSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

// Storage privado: fuera de todo directorio servido como estático. Solo se accede
// vía /api/firmas/:id con URL firmada de corta duración.
const STORAGE_DIR = join(__dirname, "storage", "firmas");
mkdirSync(STORAGE_DIR, { recursive: true });

// Sin secreto configurado se genera uno por proceso: las URLs firmadas mueren al
// reiniciar, lo cual es aceptable porque duran minutos.
const SECRETO = process.env.FIRMA_URL_SECRET || randomBytes(32).toString("hex");

const MAX_BYTES = 1024 * 1024;
const MAGIA_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export function decodificarFirma(dataUrl) {
  if (typeof dataUrl !== "string") return null;
  const m = dataUrl.match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return null;
  const buf = Buffer.from(m[1], "base64");
  if (buf.length < MAGIA_PNG.length || buf.length > MAX_BYTES) return null;
  if (!buf.subarray(0, MAGIA_PNG.length).equals(MAGIA_PNG)) return null;
  return buf;
}

export function guardarFirma(campamentoId, inscripcionId, png) {
  mkdirSync(join(STORAGE_DIR, campamentoId), { recursive: true });
  const ruta = join(campamentoId, `${inscripcionId}.png`);
  writeFileSync(join(STORAGE_DIR, ruta), png);
  return ruta;
}

export function borrarFirma(ruta) {
  const abs = join(STORAGE_DIR, ruta);
  if (existsSync(abs)) unlinkSync(abs);
}

export function leerFirma(ruta) {
  const abs = join(STORAGE_DIR, ruta);
  return existsSync(abs) ? readFileSync(abs) : null;
}

function firmar(payload) {
  return createHmac("sha256", SECRETO).update(payload).digest("hex");
}

export function urlFirmada(inscripcionId, ttlSegundos = 300) {
  const exp = Math.floor(Date.now() / 1000) + ttlSegundos;
  return `/api/firmas/${inscripcionId}?exp=${exp}&sig=${firmar(`${inscripcionId}.${exp}`)}`;
}

export function verificarUrlFirmada(inscripcionId, exp, sig) {
  const expNum = Number(exp);
  if (!Number.isInteger(expNum) || expNum < Math.floor(Date.now() / 1000)) return false;
  if (typeof sig !== "string" || !/^[0-9a-f]{64}$/.test(sig)) return false;
  const esperada = Buffer.from(firmar(`${inscripcionId}.${expNum}`));
  return timingSafeEqual(esperada, Buffer.from(sig));
}
