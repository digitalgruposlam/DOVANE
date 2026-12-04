export type PlanDayOption = {
  key: string;
  label: string;
  /** YYYY-MM-DD */
  date: string;
};

const DAY_NAMES = [
  "domingo",
  "lunes",
  "martes",
  "miércoles",
  "jueves",
  "viernes",
  "sábado",
] as const;

function toDateKey(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Próximos 7 días: Hoy, Mañana, Este viernes… */
export function getPlanDayOptions(from = new Date()): PlanDayOption[] {
  const base = new Date(from);
  base.setHours(12, 0, 0, 0);

  return Array.from({ length: 7 }, (_, offset) => {
    const date = new Date(base);
    date.setDate(base.getDate() + offset);
    const dayName = DAY_NAMES[date.getDay()];
    const key = toDateKey(date);

    let label: string;
    if (offset === 0) label = "Hoy";
    else if (offset === 1) label = "Mañana";
    else label = `Este ${dayName}`;

    return { key, label, date: key };
  });
}
