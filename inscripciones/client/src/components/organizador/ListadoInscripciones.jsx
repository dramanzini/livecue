import { useEffect, useMemo, useState } from "react";
import { listarInscripciones, urlExportCsv } from "../../api.js";
import FirmaModal from "./FirmaModal.jsx";

function fechaCorta(iso) {
  return new Date(iso).toLocaleDateString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export default function ListadoInscripciones({ campamentoId }) {
  const [token, setToken] = useState(() => sessionStorage.getItem("admin_token") ?? "");
  const [tokenBorrador, setTokenBorrador] = useState("");
  const [respuesta, setRespuesta] = useState(null);
  const [error, setError] = useState(null);
  const [filtro, setFiltro] = useState("");
  const [soloMedicamentos, setSoloMedicamentos] = useState(false);
  const [firmaAbierta, setFirmaAbierta] = useState(null);

  async function cargar(tokenActual) {
    setError(null);
    setRespuesta(null);
    const { ok, status, cuerpo } = await listarInscripciones(campamentoId, tokenActual);
    if (ok) {
      setRespuesta(cuerpo);
      return;
    }
    if (status === 401 || status === 503) {
      sessionStorage.removeItem("admin_token");
      setToken("");
      setError(cuerpo?.error ?? "Token inválido.");
      return;
    }
    setError(cuerpo?.error ?? "No pudimos cargar el listado. Probá de nuevo.");
  }

  useEffect(() => {
    if (token) cargar(token);
  }, [token, campamentoId]);

  const filtradas = useMemo(() => {
    if (!respuesta) return [];
    const texto = filtro.trim().toLowerCase();
    return respuesta.inscripciones.filter((i) => {
      if (soloMedicamentos && !i.toma_medicamento) return false;
      if (!texto) return true;
      return (
        i.nombre_completo.toLowerCase().includes(texto) ||
        i.dni.includes(texto) ||
        i.contacto_emergencia_nombre.toLowerCase().includes(texto)
      );
    });
  }, [respuesta, filtro, soloMedicamentos]);

  if (!token) {
    return (
      <main className="pagina pagina-angosta">
        <h1>Panel del organizador</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const t = tokenBorrador.trim();
            if (!t) return;
            sessionStorage.setItem("admin_token", t);
            setToken(t);
          }}
        >
          <div className="campo">
            <label htmlFor="token">Token de acceso</label>
            <input
              id="token"
              type="password"
              value={tokenBorrador}
              onChange={(e) => setTokenBorrador(e.target.value)}
            />
            {error && <p className="error" role="alert">{error}</p>}
          </div>
          <button type="submit" className="boton-principal">
            Entrar
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className="pagina pagina-ancha">
      <h1>Inscripciones</h1>
      {respuesta && <p className="subtitulo">{respuesta.campamento.nombre}</p>}

      {error && <p className="error" role="alert">{error}</p>}
      {!respuesta && !error && <p className="ayuda">Cargando…</p>}

      {respuesta && (
        <>
          <div className="controles-listado">
            <input
              type="search"
              placeholder="Buscar por nombre, DNI o contacto"
              aria-label="Buscar inscripciones"
              value={filtro}
              onChange={(e) => setFiltro(e.target.value)}
            />
            <label className="toggle">
              <input
                type="checkbox"
                checked={soloMedicamentos}
                onChange={(e) => setSoloMedicamentos(e.target.checked)}
              />
              Solo con medicamentos
            </label>
            <a
              className="boton-secundario"
              href={urlExportCsv(campamentoId, token)}
              download="inscripciones.csv"
            >
              Exportar CSV
            </a>
            <button type="button" className="boton-secundario" onClick={() => cargar(token)}>
              Recargar
            </button>
          </div>

          <p className="ayuda">
            {filtradas.length} de {respuesta.inscripciones.length} inscripciones
          </p>

          <div className="tabla-scroll">
            <table>
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>DNI</th>
                  <th>Contacto de emergencia</th>
                  <th>Obra social</th>
                  <th>Medicamento</th>
                  <th>Fecha</th>
                  <th>Firma</th>
                </tr>
              </thead>
              <tbody>
                {filtradas.map((i) => (
                  <tr key={i.id}>
                    <td>{i.nombre_completo}</td>
                    <td>{i.dni}</td>
                    <td>
                      {i.contacto_emergencia_nombre}
                      <br />
                      <a href={`tel:${i.contacto_emergencia_telefono}`}>
                        {i.contacto_emergencia_telefono}
                      </a>
                    </td>
                    <td>{i.tiene_obra_social ? i.obra_social || "Sí" : "No"}</td>
                    <td>
                      {i.toma_medicamento ? (
                        <span className="chip chip-alerta" title={i.medicamento_detalle}>
                          Sí
                        </span>
                      ) : (
                        "No"
                      )}
                    </td>
                    <td>{fechaCorta(i.creado_en)}</td>
                    <td>
                      <button
                        type="button"
                        className="boton-secundario"
                        onClick={() => setFirmaAbierta(i)}
                      >
                        Ver
                      </button>
                    </td>
                  </tr>
                ))}
                {filtradas.length === 0 && (
                  <tr>
                    <td colSpan={7} className="vacio">
                      No hay inscripciones que coincidan.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {firmaAbierta && (
        <FirmaModal inscripcion={firmaAbierta} onCerrar={() => setFirmaAbierta(null)} />
      )}
    </main>
  );
}
