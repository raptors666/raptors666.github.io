import type { Instrumentation } from "next";

/** Erreurs serveur non prévues : elles rejoignent le journal de l'espace administrateur. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { logError } = await import("@/lib/errors");
  await logError(`serveur ${request.method} ${context.routePath}`, error);
};
