import express from "express";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";

import { asegurarCampamentoDemo } from "./db.js";
import { router } from "./inscripciones.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3001);

const app = express();

// Detrás de un reverse proxy hay que activarlo para que el rate limit vea la IP real.
if (process.env.TRUST_PROXY === "1") app.set("trust proxy", true);

// El body trae la firma en base64; 2mb alcanza de sobra.
app.use(express.json({ limit: "2mb" }));

app.use(router);

// ---- Cliente buildeado -----------------------------------------------------

const clientDist = join(__dirname, "..", "client", "dist");
if (existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(["/inscripcion/:campamentoId", "/organizador/:campamentoId"], (_req, res) => {
    res.sendFile(join(clientDist, "index.html"));
  });
}

// Datos de salud de menores: nunca loguear el body ni mandarlo a ningún lado.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err?.type === "entity.parse.failed" || err?.type === "entity.too.large") {
    res.status(400).json({ errores: { _form: "No pudimos leer el envío. Probá de nuevo." } });
    return;
  }
  console.error(`[error] ${req.method} ${req.path}: ${err?.message}`);
  res.status(500).json({ errores: { _form: "Algo salió mal en el servidor. Probá de nuevo." } });
});

const demo = asegurarCampamentoDemo();

app.listen(PORT, () => {
  console.log(`Inscripciones escuchando en http://localhost:${PORT}`);
  console.log(`  Formulario:  /inscripcion/${demo.id}`);
  console.log(`  Organizador: /organizador/${demo.id}  (requiere ADMIN_TOKEN)`);
  if (!process.env.ADMIN_TOKEN) {
    console.warn("  Aviso: ADMIN_TOKEN no está configurado; la vista del organizador está deshabilitada.");
  }
});
