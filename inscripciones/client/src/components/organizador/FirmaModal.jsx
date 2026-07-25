import { useEffect, useRef } from "react";

export default function FirmaModal({ inscripcion, onCerrar }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    const alCancelar = () => onCerrar();
    dialog.addEventListener("close", alCancelar);
    return () => dialog.removeEventListener("close", alCancelar);
  }, [onCerrar]);

  return (
    <dialog ref={dialogRef} className="modal-firma">
      <h2>Firma — {inscripcion.nombre_completo}</h2>
      <img
        src={inscripcion.firma_url_firmada}
        alt={`Firma del adulto responsable de ${inscripcion.nombre_completo}`}
      />
      <p className="ayuda">
        El link de la imagen vence a los pocos minutos; si no carga, recargá el listado.
      </p>
      <button type="button" className="boton-secundario" onClick={() => dialogRef.current.close()}>
        Cerrar
      </button>
    </dialog>
  );
}
