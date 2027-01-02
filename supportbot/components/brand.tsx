import Link from "next/link";

/** Robot dans une bulle de discussion. Même dessin que app/icon.svg. */
export function LogoMark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <g fill="var(--accent)">
        <path d="M24 2.5a2 2 0 0 1 2 2V10h-4V4.5a2 2 0 0 1 2-2Z" />
        <rect x="1.5" y="19" width="6" height="12" rx="3" />
        <rect x="40.5" y="19" width="6" height="12" rx="3" />
        <path d="M17 8h14c7.7 0 13 5.3 13 13v6c0 7.7-5.3 13-13 13h-3l-5.5 5.6c-.9.9-2.5.3-2.5-1V40h-3C9.3 40 4 34.7 4 27v-6C4 13.3 9.3 8 17 8Z" />
      </g>
      <rect x="9.5" y="14" width="29" height="20" rx="9.5" fill="#fff" />
      <path d="M18 21v3.5M30 21v3.5" stroke="#14111f" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M21 28.2c1.8 1.5 4.2 1.5 6 0" stroke="#14111f" strokeWidth="2.2" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 rounded-lg text-xl font-bold tracking-tight">
      <LogoMark /> SupportBot
    </Link>
  );
}

/** Mascotte : robot blanc, visière noire, casque violet, qui salue. */
export function Mascot({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 260 240" className={className} aria-hidden>
      <defs>
        <linearGradient id="m-shell" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" /><stop offset=".55" stopColor="#eeecf8" /><stop offset="1" stopColor="#c3bde0" />
        </linearGradient>
        <linearGradient id="m-violet" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8d70ff" /><stop offset="1" stopColor="#4620cf" />
        </linearGradient>
        <radialGradient id="m-visor" cx=".35" cy=".25" r=".9">
          <stop offset="0" stopColor="#3a3552" /><stop offset=".45" stopColor="#14111f" /><stop offset="1" stopColor="#08060f" />
        </radialGradient>
        <linearGradient id="m-eye" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#a5f1ff" /><stop offset="1" stopColor="#7d8dff" /></linearGradient>
      </defs>
      {/* bras levé */}
      <g className="wave" style={{ transformOrigin: "88px 205px" }}>
        <path d="M92 206C66 204 50 184 46 154" stroke="url(#m-shell)" strokeWidth="23" strokeLinecap="round" fill="none" />
        <circle cx="49" cy="164" r="13.5" fill="url(#m-violet)" />
        <g fill="url(#m-shell)" stroke="#b5aed6" strokeWidth="1.2">
          <rect x="20" y="118" width="12" height="28" rx="6" transform="rotate(-24 26 132)" />
          <rect x="33" y="106" width="12" height="34" rx="6" transform="rotate(-7 39 123)" />
          <rect x="47" y="107" width="12" height="33" rx="6" transform="rotate(8 53 123)" />
          <rect x="60" y="126" width="11" height="25" rx="5.5" transform="rotate(44 65 138)" />
          <ellipse cx="45" cy="146" rx="18.5" ry="17" stroke="none" />
        </g>
      </g>
      {/* corps */}
      <path d="M82 240c0-37 23-58 65-58s65 21 65 58Z" fill="url(#m-shell)" />
      <path d="M212 240c0-17-5-31-14-41 15 5 27 20 29 41Z" fill="url(#m-violet)" />
      <path d="M121 184c4 11 14 17 26 17s22-6 26-17c-8-3-16-4-26-4s-18 1-26 4Z" fill="url(#m-violet)" />
      <circle cx="147" cy="223" r="8" fill="url(#m-violet)" />
      {/* casque et tête */}
      <g transform="rotate(5 147 105)">
        <path d="M70 104C70 52 102 22 147 22s77 30 77 82" stroke="url(#m-violet)" strokeWidth="11" strokeLinecap="round" fill="none" />
        <rect x="74" y="35" width="146" height="145" rx="62" fill="url(#m-shell)" />
        <rect x="88" y="62" width="118" height="91" rx="40" fill="url(#m-visor)" />
        <path d="M104 78c8-8 20-11 34-11" stroke="#fff" strokeOpacity=".28" strokeWidth="5" strokeLinecap="round" fill="none" />
        <g className="blink" stroke="url(#m-eye)" strokeWidth="7" strokeLinecap="round" fill="none">
          <path d="M113 106c3-9 15-9 18 0" /><path d="M163 106c3-9 15-9 18 0" />
        </g>
        <path d="M137 123c5 7 15 7 20 0" stroke="url(#m-eye)" strokeWidth="5" strokeLinecap="round" fill="none" />
        <rect x="57" y="85" width="25" height="49" rx="12.5" fill="url(#m-violet)" />
        <rect x="212" y="85" width="25" height="49" rx="12.5" fill="url(#m-violet)" />
        <path d="M224 132c0 21-13 32-34 34" stroke="#4620cf" strokeWidth="5" strokeLinecap="round" fill="none" />
        <circle cx="187" cy="166" r="6.5" fill="#4620cf" />
      </g>
    </svg>
  );
}

export function Rocket({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 150" className={className} aria-hidden>
      <defs>
        <linearGradient id="r-body" x1="0" x2="1"><stop offset="0" stopColor="#fff" /><stop offset=".6" stopColor="#ece9f8" /><stop offset="1" stopColor="#b9b2da" /></linearGradient>
        <linearGradient id="r-v" x1="0" x2="1"><stop offset="0" stopColor="#8d70ff" /><stop offset="1" stopColor="#4620cf" /></linearGradient>
      </defs>
      <g transform="rotate(24 60 75)">
        <path d="M48 110c0 15 7 20 12 32 5-12 12-17 12-32Z" fill="#ffb02e" /><path d="M54 110c0 9 3 12 6 20 3-8 6-11 6-20Z" fill="#fff0b8" />
        <path d="M37 74 21 95c-2 3-2 15-1 18l20-11ZM83 74l16 21c2 3 2 15 1 18l-20-11Z" fill="url(#r-v)" />
        <path d="M60 10c19 17 26 38 26 58 0 16-4 29-9 38H43c-5-9-9-22-9-38 0-20 7-41 26-58Z" fill="url(#r-body)" />
        <path d="M60 10c9 8 15.5 17 19.5 27h-39C44.5 27 51 18 60 10Z" fill="url(#r-v)" />
        <circle cx="60" cy="61" r="14" fill="url(#r-v)" /><circle cx="60" cy="61" r="8.5" fill="#14111f" /><path d="M55 58c1-2 3-3 5-3" stroke="#a5f1ff" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <rect x="45" y="103" width="30" height="8" rx="3" fill="#4620cf" />
      </g>
    </svg>
  );
}
