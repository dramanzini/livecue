import FormularioInscripcion from "./components/FormularioInscripcion.jsx";
import ListadoInscripciones from "./components/organizador/ListadoInscripciones.jsx";

function parsearRuta() {
  const partes = window.location.pathname.split("/").filter(Boolean);
  if (partes[0] === "inscripcion" && partes[1]) {
    return { vista: "inscripcion", campamentoId: partes[1] };
  }
  if (partes[0] === "organizador" && partes[1]) {
    return { vista: "organizador", campamentoId: partes[1] };
  }
  return { vista: "inicio" };
}

export default function App() {
  const ruta = parsearRuta();

  if (ruta.vista === "inscripcion") {
    return <FormularioInscripcion campamentoId={ruta.campamentoId} />;
  }
  if (ruta.vista === "organizador") {
    return <ListadoInscripciones campamentoId={ruta.campamentoId} />;
  }
  return (
    <main className="pagina pagina-angosta">
      <h1>Inscripciones a campamento</h1>
      <p>
        Para inscribir a un chico necesitás el link del campamento:{" "}
        <code>/inscripcion/&lt;id-del-campamento&gt;</code>. Pedíselo al organizador.
      </p>
      <p>
        Si sos el organizador, tu panel está en{" "}
        <code>/organizador/&lt;id-del-campamento&gt;</code>.
      </p>
    </main>
  );
}
