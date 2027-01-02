const TZ = "Europe/Paris";
export const euros = (cents: number) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
export const nombre = (n: number) => new Intl.NumberFormat("fr-FR").format(n);
export const dateTime = (d: string | Date) =>
  new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: TZ }).format(new Date(d));
export const dateOnly = (d: string | Date) =>
  new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: TZ }).format(new Date(d)).replace(/^1 /, "1er ");
export const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)} %` : "—");
/** Jour « AAAA-MM-JJ » venant de la base, sans décalage de fuseau. */
export const shortDay = (day: string, withWeekday = false) =>
  new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", weekday: withWeekday ? "short" : undefined, timeZone: "UTC" })
    .format(new Date(`${day}T00:00:00Z`));
export const initials = (s: string) => s.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";
