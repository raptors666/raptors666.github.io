import "server-only";

/** Variable obligatoire, lue au moment où elle sert pour que la vitrine fonctionne sans elle. */
export function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variable d'environnement manquante : ${name}`);
  return value;
}

export const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
export const stripeConfigured = () => Boolean(process.env.STRIPE_SECRET_KEY);
