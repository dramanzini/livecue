async function parsearRespuesta(res) {
  let cuerpo = null;
  try {
    cuerpo = await res.json();
  } catch {
    // respuesta sin JSON (proxy caído, HTML de error, etc.)
  }
  return { ok: res.ok, status: res.status, cuerpo };
}

export async function obtenerCampamento(campamentoId) {
  const res = await fetch(`/api/campamentos/${encodeURIComponent(campamentoId)}`);
  return parsearRespuesta(res);
}

export async function crearInscripcion(campamentoId, datos, firmaPng) {
  const res = await fetch(
    `/api/campamentos/${encodeURIComponent(campamentoId)}/inscripciones`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ datos, firma_png: firmaPng }),
    }
  );
  return parsearRespuesta(res);
}

export async function listarInscripciones(campamentoId, token) {
  const res = await fetch(
    `/api/campamentos/${encodeURIComponent(campamentoId)}/inscripciones`,
    { headers: { "x-admin-token": token } }
  );
  return parsearRespuesta(res);
}

export function urlExportCsv(campamentoId, token) {
  const sep = (navigator.language || "").toLowerCase().startsWith("es") ? ";" : ",";
  const params = new URLSearchParams({ token, sep });
  return `/api/campamentos/${encodeURIComponent(campamentoId)}/inscripciones.csv?${params}`;
}
