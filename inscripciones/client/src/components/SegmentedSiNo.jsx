// Par de botones grandes Sí/No (en vez de un <select>): cómodo con el pulgar.
export default function SegmentedSiNo({ valor, onCambio, etiquetaId, errorId }) {
  return (
    <div
      className="segmentado"
      role="group"
      aria-labelledby={etiquetaId}
      aria-describedby={errorId}
    >
      <button
        type="button"
        className={valor === true ? "activo" : ""}
        aria-pressed={valor === true}
        onClick={() => onCambio(true)}
      >
        Sí
      </button>
      <button
        type="button"
        className={valor === false ? "activo" : ""}
        aria-pressed={valor === false}
        onClick={() => onCambio(false)}
      >
        No
      </button>
    </div>
  );
}
