import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "data");
mkdirSync(DATA_DIR, { recursive: true });

export const db = new DatabaseSync(join(DATA_DIR, "inscripciones.sqlite"));

db.exec("PRAGMA journal_mode = WAL");
db.exec("PRAGMA foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS campamento (
    id        TEXT PRIMARY KEY,
    nombre    TEXT NOT NULL,
    creado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );

  CREATE TABLE IF NOT EXISTS inscripcion (
    id                           TEXT PRIMARY KEY,
    campamento_id                TEXT NOT NULL REFERENCES campamento(id),
    nombre_completo              TEXT NOT NULL,
    dni                          TEXT NOT NULL,
    tiene_obra_social            INTEGER NOT NULL,
    obra_social                  TEXT NOT NULL DEFAULT '',
    contacto_emergencia_nombre   TEXT NOT NULL,
    contacto_emergencia_telefono TEXT NOT NULL,
    toma_medicamento             INTEGER NOT NULL,
    medicamento_detalle          TEXT NOT NULL DEFAULT '',
    informacion_adicional        TEXT NOT NULL DEFAULT '',
    autoriza_participacion       INTEGER NOT NULL,
    firma_url                    TEXT NOT NULL,
    firmado_en                   TEXT NOT NULL,
    creado_en                    TEXT NOT NULL
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_inscripcion_campamento_dni
    ON inscripcion (campamento_id, dni);
`);

export function buscarCampamento(id) {
  return db.prepare("SELECT id, nombre FROM campamento WHERE id = ?").get(id) ?? null;
}

// Sin panel de alta de campamentos todavía: se crea uno de muestra la primera vez
// para poder probar el flujo completo.
export function asegurarCampamentoDemo() {
  const { n } = db.prepare("SELECT COUNT(*) AS n FROM campamento").get();
  if (n === 0) {
    db.prepare("INSERT INTO campamento (id, nombre) VALUES (?, ?)").run(
      randomUUID(),
      "Campamento de verano"
    );
  }
  return db.prepare("SELECT id, nombre FROM campamento ORDER BY creado_en LIMIT 1").get();
}
