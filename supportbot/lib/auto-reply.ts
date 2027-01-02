/** Minuscules, sans accents ni ponctuation, espaces simples. */
export const normalize = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Première réponse dont un mot-clé (mot ou expression entière) figure dans le message. */
export function matchAutoReply<T extends { keywords: string[] }>(message: string, replies: T[]): T | undefined {
  const haystack = ` ${normalize(message)} `;
  return replies.find((r) => r.keywords.some((k) => normalize(k) && haystack.includes(` ${normalize(k)} `)));
}
