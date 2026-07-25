// Rate limit por IP con ventana deslizante, en memoria. Suficiente para un solo
// proceso; si esto escala a varias instancias hay que moverlo a un store compartido.

const registros = new Map();

const limpieza = setInterval(() => {
  const ahora = Date.now();
  for (const [ip, marcas] of registros) {
    const vivas = marcas.filter((t) => ahora - t < 10 * 60_000);
    if (vivas.length === 0) registros.delete(ip);
    else registros.set(ip, vivas);
  }
}, 60_000);
limpieza.unref();

export function rateLimitPorIp({ max = 5, ventanaMs = 60_000 } = {}) {
  return (req, res, next) => {
    const ahora = Date.now();
    const marcas = (registros.get(req.ip) ?? []).filter((t) => ahora - t < ventanaMs);
    if (marcas.length >= max) {
      res.status(429).json({
        errores: { _form: "Demasiados envíos seguidos. Esperá un minuto y probá de nuevo." },
      });
      return;
    }
    marcas.push(ahora);
    registros.set(req.ip, marcas);
    next();
  };
}
