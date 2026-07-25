import { useEffect, useRef, useState } from "react";
import { inscripcionInput, erroresPorCampo, ORDEN_CAMPOS } from "shared/schema.js";
import { obtenerCampamento, crearInscripcion } from "../api.js";
import SegmentedSiNo from "./SegmentedSiNo.jsx";
import FirmaCanvas from "./FirmaCanvas.jsx";
import Confirmacion from "./Confirmacion.jsx";

const DATOS_INICIALES = {
  nombre_completo: "",
  dni: "",
  tiene_obra_social: null,
  obra_social: "",
  contacto_emergencia_nombre: "",
  contacto_emergencia_telefono: "",
  toma_medicamento: null,
  medicamento_detalle: "",
  informacion_adicional: "",
  autoriza_participacion: false,
};

function Error({ id, mensaje }) {
  if (!mensaje) return null;
  return (
    <p className="error" id={id} role="alert">
      {mensaje}
    </p>
  );
}

export default function FormularioInscripcion({ campamentoId }) {
  const [campamento, setCampamento] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [datos, setDatos] = useState(DATOS_INICIALES);
  const [errores, setErrores] = useState({});
  const [enviando, setEnviando] = useState(false);
  const [inscripto, setInscripto] = useState(null);
  const firmaRef = useRef(null);
  const camposRef = useRef({});

  useEffect(() => {
    let vigente = true;
    obtenerCampamento(campamentoId).then(({ ok, cuerpo }) => {
      if (!vigente) return;
      setCampamento(ok ? cuerpo : null);
      setCargando(false);
    });
    return () => {
      vigente = false;
    };
  }, [campamentoId]);

  function cambiar(campo, valor) {
    setDatos((d) => {
      const nuevos = { ...d, [campo]: valor };
      // Los condicionales se limpian al marcar "No".
      if (campo === "tiene_obra_social" && valor === false) nuevos.obra_social = "";
      if (campo === "toma_medicamento" && valor === false) nuevos.medicamento_detalle = "";
      return nuevos;
    });
    setErrores((e) => {
      if (!e[campo] && !e._form) return e;
      const { [campo]: _quitado, _form, ...resto } = e;
      return resto;
    });
  }

  function scrollAlPrimerError(erroresNuevos) {
    const primero = ORDEN_CAMPOS.find((c) => erroresNuevos[c]);
    const nodo = primero && camposRef.current[primero];
    if (!nodo) return;
    nodo.scrollIntoView({ behavior: "smooth", block: "center" });
    const foco = nodo.querySelector("input, textarea, button, canvas");
    foco?.focus({ preventScroll: true });
  }

  async function enviar(e) {
    e.preventDefault();
    if (enviando) return;

    // Misma validación que el servidor, sin llamar al endpoint si algo falta.
    const parseado = inscripcionInput.safeParse(datos);
    const erroresNuevos = parseado.success ? {} : erroresPorCampo(parseado.error);
    if (!firmaRef.current?.tieneTrazos()) erroresNuevos.firma = "Falta la firma";

    if (Object.keys(erroresNuevos).length > 0) {
      setErrores(erroresNuevos);
      scrollAlPrimerError(erroresNuevos);
      return;
    }

    setErrores({});
    setEnviando(true);
    try {
      const firmaPng = firmaRef.current.exportarPng();
      const { ok, cuerpo } = await crearInscripcion(campamentoId, parseado.data, firmaPng);
      if (ok) {
        setInscripto(cuerpo.nombre_completo);
        return;
      }
      const delServidor = cuerpo?.errores ?? {
        _form: "No pudimos guardar la inscripción. Revisá la conexión y probá de nuevo.",
      };
      setErrores(delServidor);
      scrollAlPrimerError(delServidor);
    } catch {
      setErrores({ _form: "Sin conexión. Tus datos siguen acá: probá de nuevo en un rato." });
    } finally {
      setEnviando(false);
    }
  }

  function otraInscripcion() {
    setDatos(DATOS_INICIALES);
    setErrores({});
    setInscripto(null);
    window.scrollTo(0, 0);
  }

  if (cargando) {
    return (
      <main className="pagina pagina-angosta">
        <p className="ayuda">Cargando…</p>
      </main>
    );
  }
  if (!campamento) {
    return (
      <main className="pagina pagina-angosta">
        <h1>Link inválido</h1>
        <p>Ese campamento no existe o el link venció. Pedile el link de nuevo al organizador.</p>
      </main>
    );
  }
  if (inscripto) {
    return <Confirmacion nombre={inscripto} onOtra={otraInscripcion} />;
  }

  const ref = (campo) => (nodo) => {
    camposRef.current[campo] = nodo;
  };

  return (
    <main className="pagina pagina-angosta">
      <h1>Inscripción</h1>
      <p className="subtitulo">{campamento.nombre}</p>

      <form onSubmit={enviar} noValidate>
        <div className="campo" ref={ref("nombre_completo")}>
          <label htmlFor="nombre_completo">Nombre y apellido del chico/a</label>
          <input
            id="nombre_completo"
            type="text"
            autoComplete="off"
            value={datos.nombre_completo}
            onChange={(e) => cambiar("nombre_completo", e.target.value)}
            aria-invalid={Boolean(errores.nombre_completo)}
            aria-describedby="error-nombre_completo"
          />
          <Error id="error-nombre_completo" mensaje={errores.nombre_completo} />
        </div>

        <div className="campo" ref={ref("dni")}>
          <label htmlFor="dni">DNI del chico/a</label>
          <input
            id="dni"
            type="text"
            inputMode="numeric"
            placeholder="Sin puntos"
            value={datos.dni}
            onChange={(e) => cambiar("dni", e.target.value.replace(/\D/g, "").slice(0, 9))}
            aria-invalid={Boolean(errores.dni)}
            aria-describedby="error-dni"
          />
          <Error id="error-dni" mensaje={errores.dni} />
        </div>

        <div className="campo" ref={ref("tiene_obra_social")}>
          <span className="etiqueta" id="etiqueta-obra-social">
            ¿Tiene obra social o prepaga?
          </span>
          <SegmentedSiNo
            valor={datos.tiene_obra_social}
            onCambio={(v) => cambiar("tiene_obra_social", v)}
            etiquetaId="etiqueta-obra-social"
            errorId="error-tiene_obra_social"
          />
          <Error id="error-tiene_obra_social" mensaje={errores.tiene_obra_social} />
        </div>

        {datos.tiene_obra_social === true && (
          <div className="campo campo-condicional" ref={ref("obra_social")}>
            <label htmlFor="obra_social">¿Cuál?</label>
            <input
              id="obra_social"
              type="text"
              value={datos.obra_social}
              onChange={(e) => cambiar("obra_social", e.target.value)}
              aria-invalid={Boolean(errores.obra_social)}
              aria-describedby="error-obra_social"
            />
            <Error id="error-obra_social" mensaje={errores.obra_social} />
          </div>
        )}

        <div className="campo" ref={ref("contacto_emergencia_nombre")}>
          <label htmlFor="contacto_emergencia_nombre">
            Contacto de emergencia (nombre y parentesco)
          </label>
          <input
            id="contacto_emergencia_nombre"
            type="text"
            value={datos.contacto_emergencia_nombre}
            onChange={(e) => cambiar("contacto_emergencia_nombre", e.target.value)}
            aria-invalid={Boolean(errores.contacto_emergencia_nombre)}
            aria-describedby="error-contacto_emergencia_nombre"
          />
          <Error
            id="error-contacto_emergencia_nombre"
            mensaje={errores.contacto_emergencia_nombre}
          />
        </div>

        <div className="campo" ref={ref("contacto_emergencia_telefono")}>
          <label htmlFor="contacto_emergencia_telefono">Teléfono de emergencia</label>
          <input
            id="contacto_emergencia_telefono"
            type="tel"
            autoComplete="tel"
            value={datos.contacto_emergencia_telefono}
            onChange={(e) => cambiar("contacto_emergencia_telefono", e.target.value)}
            aria-invalid={Boolean(errores.contacto_emergencia_telefono)}
            aria-describedby="error-contacto_emergencia_telefono"
          />
          <Error
            id="error-contacto_emergencia_telefono"
            mensaje={errores.contacto_emergencia_telefono}
          />
        </div>

        <div className="campo" ref={ref("toma_medicamento")}>
          <span className="etiqueta" id="etiqueta-medicamento">
            ¿Toma algún medicamento?
          </span>
          <SegmentedSiNo
            valor={datos.toma_medicamento}
            onCambio={(v) => cambiar("toma_medicamento", v)}
            etiquetaId="etiqueta-medicamento"
            errorId="error-toma_medicamento"
          />
          <Error id="error-toma_medicamento" mensaje={errores.toma_medicamento} />
        </div>

        {datos.toma_medicamento === true && (
          <div className="campo campo-condicional" ref={ref("medicamento_detalle")}>
            <label htmlFor="medicamento_detalle">¿Cuál y cada cuánto?</label>
            <textarea
              id="medicamento_detalle"
              rows={3}
              value={datos.medicamento_detalle}
              onChange={(e) => cambiar("medicamento_detalle", e.target.value)}
              aria-invalid={Boolean(errores.medicamento_detalle)}
              aria-describedby="error-medicamento_detalle"
            />
            <Error id="error-medicamento_detalle" mensaje={errores.medicamento_detalle} />
          </div>
        )}

        <div className="campo" ref={ref("informacion_adicional")}>
          <label htmlFor="informacion_adicional">
            Información adicional <span className="opcional">(opcional)</span>
          </label>
          <textarea
            id="informacion_adicional"
            rows={3}
            placeholder="Alergias, comidas, miedos, lo que el organizador tenga que saber."
            value={datos.informacion_adicional}
            onChange={(e) => cambiar("informacion_adicional", e.target.value)}
            aria-describedby="error-informacion_adicional"
          />
          <Error id="error-informacion_adicional" mensaje={errores.informacion_adicional} />
        </div>

        <div className="campo" ref={ref("autoriza_participacion")}>
          <label
            className={`autorizacion ${datos.autoriza_participacion ? "marcada" : ""}`}
            htmlFor="autoriza_participacion"
          >
            <input
              id="autoriza_participacion"
              type="checkbox"
              checked={datos.autoriza_participacion}
              onChange={(e) => cambiar("autoriza_participacion", e.target.checked)}
              aria-invalid={Boolean(errores.autoriza_participacion)}
              aria-describedby="error-autoriza_participacion"
            />
            <span>Autorizo a mi hijo/a a participar del campamento.</span>
          </label>
          <Error id="error-autoriza_participacion" mensaje={errores.autoriza_participacion} />
        </div>

        <div className="campo" ref={ref("firma")}>
          <span className="etiqueta" id="etiqueta-firma">
            Firma del adulto responsable
          </span>
          <FirmaCanvas
            ref={firmaRef}
            errorId="error-firma"
            onCambio={(tiene) => {
              if (tiene) setErrores((e) => (e.firma ? { ...e, firma: undefined } : e));
            }}
          />
          <Error id="error-firma" mensaje={errores.firma} />
        </div>

        <Error id="error-form" mensaje={errores._form} />

        <button type="submit" className="boton-principal" disabled={enviando}>
          {enviando ? (
            <>
              <span className="spinner" aria-hidden="true" /> Enviando…
            </>
          ) : (
            "Enviar inscripción"
          )}
        </button>
      </form>
    </main>
  );
}
