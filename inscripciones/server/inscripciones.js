import { Router } from "express";
import { randomUUID } from "node:crypto";
import { inscripcionInput, erroresPorCampo } from "shared/schema.js";
import { db, buscarCampamento } from "./db.js";
import {
  decodificarFirma,
  guardarFirma,
  borrarFirma,
  leerFirma,
  urlFirmada,
  verificarUrlFirmada,
} from "./firmas.js";
import { rateLimitPorIp } from "./rateLimit.js";

const ADMIN_TOKEN = process.env.ADMIN_TOKEN || "";

export const router = Router();

function soloOrganizador(req, res, next) {
  if (!ADMIN_TOKEN) {
    res.status(503).json({ error: "Falta configurar ADMIN_TOKEN en el servidor." });
    return;
  }
  const token = req.get("x-admin-token") || req.query.token;
  if (token !== ADMIN_TOKEN) {
    res.status(401).json({ error: "Token inválido." });
    return;
  }
  next();
}

// ---- Público ---------------------------------------------------------------

router.get("/api/campamentos/:campamentoId", (req, res) => {
  const campamento = buscarCampamento(req.params.campamentoId);
  if (!campamento) {
    res.status(404).json({ error: "Ese campamento no existe." });
    return;
  }
  res.json({ id: campamento.id, nombre: campamento.nombre });
});

router.post(
  "/api/campamentos/:campamentoId/inscripciones",
  rateLimitPorIp({ max: 5, ventanaMs: 60_000 }),
  (req, res) => {
    const campamento = buscarCampamento(req.params.campamentoId);
    if (!campamento) {
      res.status(404).json({ errores: { _form: "Ese campamento no existe o el link venció." } });
      return;
    }

    // Misma validación que el cliente; cualquier id/firmado_en que venga en el
    // body se descarta acá.
    const parseado = inscripcionInput.safeParse(req.body?.datos);
    const errores = parseado.success ? {} : erroresPorCampo(parseado.error);

    const png = decodificarFirma(req.body?.firma_png);
    if (!png) errores.firma = errores.firma ?? "Falta la firma";

    if (Object.keys(errores).length > 0) {
      res.status(422).json({ errores });
      return;
    }

    const datos = parseado.data;
    const id = randomUUID();
    const ahora = new Date().toISOString();
    const firmaRuta = guardarFirma(campamento.id, id, png);

    try {
      db.prepare(
        `INSERT INTO inscripcion (
           id, campamento_id, nombre_completo, dni,
           tiene_obra_social, obra_social,
           contacto_emergencia_nombre, contacto_emergencia_telefono,
           toma_medicamento, medicamento_detalle, informacion_adicional,
           autoriza_participacion, firma_url, firmado_en, creado_en
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        campamento.id,
        datos.nombre_completo,
        datos.dni,
        datos.tiene_obra_social ? 1 : 0,
        datos.obra_social,
        datos.contacto_emergencia_nombre,
        datos.contacto_emergencia_telefono,
        datos.toma_medicamento ? 1 : 0,
        datos.medicamento_detalle,
        datos.informacion_adicional,
        1,
        firmaRuta,
        ahora,
        ahora
      );
    } catch (err) {
      borrarFirma(firmaRuta);
      if (String(err?.message).includes("UNIQUE")) {
        res.status(409).json({
          errores: { dni: "Ya hay una inscripción con ese DNI en este campamento." },
        });
        return;
      }
      throw err;
    }

    res.status(201).json({ id, nombre_completo: datos.nombre_completo });
  }
);

router.get("/api/firmas/:inscripcionId", (req, res) => {
  const { inscripcionId } = req.params;
  if (!verificarUrlFirmada(inscripcionId, req.query.exp, req.query.sig)) {
    res.status(403).json({ error: "El link de la firma venció. Recargá el listado." });
    return;
  }
  const fila = db
    .prepare("SELECT firma_url FROM inscripcion WHERE id = ?")
    .get(inscripcionId);
  const png = fila ? leerFirma(fila.firma_url) : null;
  if (!png) {
    res.status(404).json({ error: "Firma no encontrada." });
    return;
  }
  res.set("Content-Type", "image/png");
  res.set("Cache-Control", "private, no-store");
  res.send(png);
});

// ---- Organizador -----------------------------------------------------------

router.get("/api/campamentos/:campamentoId/inscripciones", soloOrganizador, (req, res) => {
  const campamento = buscarCampamento(req.params.campamentoId);
  if (!campamento) {
    res.status(404).json({ error: "Ese campamento no existe." });
    return;
  }
  const filas = db
    .prepare(
      `SELECT id, nombre_completo, dni, tiene_obra_social, obra_social,
              contacto_emergencia_nombre, contacto_emergencia_telefono,
              toma_medicamento, medicamento_detalle, informacion_adicional, creado_en
         FROM inscripcion
        WHERE campamento_id = ?
        ORDER BY creado_en DESC`
    )
    .all(campamento.id);

  res.json({
    campamento: { id: campamento.id, nombre: campamento.nombre },
    inscripciones: filas.map((f) => ({
      ...f,
      tiene_obra_social: Boolean(f.tiene_obra_social),
      toma_medicamento: Boolean(f.toma_medicamento),
      firma_url_firmada: urlFirmada(f.id),
    })),
  });
});

function campoCsv(valor, sep) {
  const s = String(valor ?? "");
  return /["\n\r]/.test(s) || s.includes(sep) ? `"${s.replaceAll('"', '""')}"` : s;
}

router.get("/api/campamentos/:campamentoId/inscripciones.csv", soloOrganizador, (req, res) => {
  const campamento = buscarCampamento(req.params.campamentoId);
  if (!campamento) {
    res.status(404).json({ error: "Ese campamento no existe." });
    return;
  }

  // Locale es-AR (Excel en español) usa ";" como separador de listas; el cliente
  // lo pide explícito con ?sep= y si no, se infiere del Accept-Language.
  const sep =
    req.query.sep === ";" || req.query.sep === ","
      ? req.query.sep
      : /\bes\b|\bes-/i.test(req.get("accept-language") ?? "")
        ? ";"
        : ",";

  const filas = db
    .prepare(
      `SELECT nombre_completo, dni, tiene_obra_social, obra_social,
              contacto_emergencia_nombre, contacto_emergencia_telefono,
              toma_medicamento, medicamento_detalle, informacion_adicional, creado_en
         FROM inscripcion
        WHERE campamento_id = ?
        ORDER BY nombre_completo COLLATE NOCASE`
    )
    .all(campamento.id);

  const encabezado = [
    "Nombre y apellido",
    "DNI",
    "Obra social",
    "Cuál",
    "Contacto de emergencia",
    "Teléfono de emergencia",
    "Toma medicamento",
    "Detalle medicamento",
    "Información adicional",
    "Fecha de inscripción",
  ];
  const lineas = [
    encabezado.join(sep),
    ...filas.map((f) =>
      [
        f.nombre_completo,
        f.dni,
        f.tiene_obra_social ? "Sí" : "No",
        f.obra_social,
        f.contacto_emergencia_nombre,
        f.contacto_emergencia_telefono,
        f.toma_medicamento ? "Sí" : "No",
        f.medicamento_detalle,
        f.informacion_adicional,
        f.creado_en,
      ]
        .map((v) => campoCsv(v, sep))
        .join(sep)
    ),
  ];

  res.set("Content-Type", "text/csv; charset=utf-8");
  res.set("Content-Disposition", 'attachment; filename="inscripciones.csv"');
  // BOM UTF-8 para que Excel lo abra con acentos bien.
  res.send("\uFEFF" + lineas.join("\r\n"));
});
