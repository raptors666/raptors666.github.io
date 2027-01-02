"use client";
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="grid min-h-[70dvh] place-content-center justify-items-center gap-4 p-6 text-center"><h1 className="text-3xl font-extrabold">Cette page n&apos;a pas pu s&apos;afficher</h1><p className="text-muted">Le problème vient de notre côté. Réessayez dans un instant.</p><button className="btn btn-primary" onClick={reset}>Réessayer</button></main>;
}
