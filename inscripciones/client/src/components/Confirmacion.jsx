export default function Confirmacion({ nombre, onOtra }) {
  return (
    <main className="pagina pagina-angosta confirmacion">
      <div className="tilde" aria-hidden="true">
        ✓
      </div>
      <h1>¡Listo!</h1>
      <p>
        La inscripción de <strong>{nombre}</strong> quedó cargada.
      </p>
      <button type="button" className="boton-principal" onClick={onOtra}>
        Cargar otra inscripción
      </button>
    </main>
  );
}
