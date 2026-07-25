import { z } from "zod";

// Esquema compartido entre cliente y servidor: la misma validación (y los mismos
// mensajes) corre en los dos lados. Los campos desconocidos (id, firmado_en, etc.)
// se descartan porque z.object() los quita por defecto.

const siONo = (mensaje) =>
  z.boolean({ required_error: mensaje, invalid_type_error: mensaje });

const texto = (mensaje, max = 200) =>
  z
    .string({ required_error: mensaje, invalid_type_error: mensaje })
    .trim()
    .min(1, mensaje)
    .max(max, `Máximo ${max} caracteres`);

export const inscripcionInput = z
  .object({
    nombre_completo: texto("Falta el nombre y apellido"),
    dni: z
      .string({ required_error: "Falta el DNI", invalid_type_error: "Falta el DNI" })
      .trim()
      .regex(/^\d{7,9}$/, "El DNI va sin puntos: entre 7 y 9 números"),
    tiene_obra_social: siONo("Marcá si tiene obra social o no"),
    obra_social: z.string().trim().max(200, "Máximo 200 caracteres").optional().default(""),
    contacto_emergencia_nombre: texto("Falta el nombre del contacto de emergencia"),
    contacto_emergencia_telefono: z
      .string({
        required_error: "Falta el teléfono de emergencia",
        invalid_type_error: "Falta el teléfono de emergencia",
      })
      .trim()
      .max(30, "Máximo 30 caracteres")
      .refine(
        (v) => v.replace(/\D/g, "").length >= 8,
        "Poné un teléfono con al menos 8 números"
      ),
    toma_medicamento: siONo("Marcá si toma algún medicamento o no"),
    medicamento_detalle: z.string().trim().max(1000, "Máximo 1000 caracteres").optional().default(""),
    informacion_adicional: z.string().trim().max(2000, "Máximo 2000 caracteres").optional().default(""),
    autoriza_participacion: z.literal(true, {
      errorMap: () => ({ message: "Para inscribirlo hay que marcar la autorización" }),
    }),
  })
  .superRefine((datos, ctx) => {
    if (datos.tiene_obra_social && !datos.obra_social) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["obra_social"],
        message: "Falta el nombre de la obra social",
      });
    }
    if (datos.toma_medicamento && !datos.medicamento_detalle) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["medicamento_detalle"],
        message: "Falta el detalle: qué toma y cada cuánto",
      });
    }
  })
  .transform((d) => ({
    ...d,
    obra_social: d.tiene_obra_social ? d.obra_social : "",
    medicamento_detalle: d.toma_medicamento ? d.medicamento_detalle : "",
  }));

// Orden visual del formulario: se usa para scrollear al primer error.
export const ORDEN_CAMPOS = [
  "nombre_completo",
  "dni",
  "tiene_obra_social",
  "obra_social",
  "contacto_emergencia_nombre",
  "contacto_emergencia_telefono",
  "toma_medicamento",
  "medicamento_detalle",
  "informacion_adicional",
  "autoriza_participacion",
  "firma",
];

export function erroresPorCampo(zodError) {
  const errores = {};
  for (const issue of zodError.issues) {
    const campo = issue.path[0] ?? "_form";
    if (!errores[campo]) errores[campo] = issue.message;
  }
  return errores;
}
