export function formatAdmissionTime(value: string, timeZone?: string | null) {
  return new Intl.DateTimeFormat("es-EC", {
    timeZone: timeZone ?? undefined,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export const admissionStatusLabels: Record<string, string> = {
  wrong_session: "Entrada de otra sesión",
  expired: "Pase vencido",
  too_early: "Ingreso todavía cerrado",
  window_closed: "Ventana de ingreso cerrada",
};
