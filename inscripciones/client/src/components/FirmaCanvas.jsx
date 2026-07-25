import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

// Firma con el dedo sobre <canvas>. Los trazos se guardan en píxeles CSS
// (independientes del devicePixelRatio) para poder re-dibujar cuando el canvas
// cambia de tamaño (rotación de pantalla) y recortar al exportar.

const GROSOR = 2.5;

function dibujarTrazo(ctx, puntos) {
  if (puntos.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(puntos[0].x, puntos[0].y);
  if (puntos.length === 1) ctx.lineTo(puntos[0].x + 0.1, puntos[0].y);
  for (let i = 1; i < puntos.length; i++) ctx.lineTo(puntos[i].x, puntos[i].y);
  ctx.stroke();
}

function prepararContexto(ctx, dpr) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.lineWidth = GROSOR;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#1a1a2e";
}

const FirmaCanvas = forwardRef(function FirmaCanvas({ onCambio, errorId }, ref) {
  const canvasRef = useRef(null);
  const trazosRef = useRef([]);
  const trazoActivoRef = useRef(null);

  function redibujar() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const { width, height } = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    const ctx = canvas.getContext("2d");
    prepararContexto(ctx, dpr);
    for (const trazo of trazosRef.current) dibujarTrazo(ctx, trazo);
    if (trazoActivoRef.current) dibujarTrazo(ctx, trazoActivoRef.current);
  }

  useEffect(() => {
    redibujar();
    const observador = new ResizeObserver(redibujar);
    observador.observe(canvasRef.current);
    return () => observador.disconnect();
  }, []);

  function posicion(e) {
    const rect = canvasRef.current.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function alBajar(e) {
    e.preventDefault();
    canvasRef.current.setPointerCapture(e.pointerId);
    trazoActivoRef.current = [posicion(e)];
    redibujar();
  }

  function alMover(e) {
    if (!trazoActivoRef.current) return;
    const punto = posicion(e);
    trazoActivoRef.current.push(punto);
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    prepararContexto(ctx, window.devicePixelRatio || 1);
    const puntos = trazoActivoRef.current;
    dibujarTrazo(ctx, puntos.slice(-2));
  }

  function alSoltar() {
    if (!trazoActivoRef.current) return;
    trazosRef.current.push(trazoActivoRef.current);
    trazoActivoRef.current = null;
    onCambio?.(true);
  }

  function limpiar() {
    trazosRef.current = [];
    trazoActivoRef.current = null;
    redibujar();
    onCambio?.(false);
  }

  useImperativeHandle(ref, () => ({
    tieneTrazos: () => trazosRef.current.length > 0,
    limpiar,
    // Exporta a PNG recortado al bounding box de los trazos, a resolución del dispositivo.
    exportarPng() {
      const trazos = trazosRef.current;
      if (trazos.length === 0) return null;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const trazo of trazos) {
        for (const p of trazo) {
          if (p.x < minX) minX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.x > maxX) maxX = p.x;
          if (p.y > maxY) maxY = p.y;
        }
      }
      const margen = GROSOR * 2;
      const ancho = Math.max(1, maxX - minX + margen * 2);
      const alto = Math.max(1, maxY - minY + margen * 2);
      const dpr = window.devicePixelRatio || 1;
      const salida = document.createElement("canvas");
      salida.width = Math.round(ancho * dpr);
      salida.height = Math.round(alto * dpr);
      const ctx = salida.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, salida.width, salida.height);
      prepararContexto(ctx, dpr);
      ctx.translate(margen - minX, margen - minY);
      for (const trazo of trazos) dibujarTrazo(ctx, trazo);
      return salida.toDataURL("image/png");
    },
  }));

  return (
    <div className="firma">
      <canvas
        ref={canvasRef}
        className="firma-canvas"
        aria-label="Área para firmar. Dibujá tu firma con el dedo o el mouse dentro del recuadro."
        aria-describedby={errorId}
        onPointerDown={alBajar}
        onPointerMove={alMover}
        onPointerUp={alSoltar}
        onPointerCancel={alSoltar}
      />
      <div className="firma-pie">
        <p className="ayuda">Firmá con el dedo (o el mouse) dentro del recuadro.</p>
        <button type="button" className="boton-secundario" onClick={limpiar}>
          Borrar firma
        </button>
      </div>
    </div>
  );
});

export default FirmaCanvas;
