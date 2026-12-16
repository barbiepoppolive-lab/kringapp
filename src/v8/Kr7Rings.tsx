/** Revamp round 4 (founder): the floating board button's mark, a glossy 3D Kring rings logo (blue → pink metallic sheen + highlight). */
export function Kr7Rings() {
  return (
    <svg viewBox="0 0 64 44" width="56" height="38" aria-hidden="true">
      <defs>
        <linearGradient id="kr7b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c9c8ff" /><stop offset=".45" stopColor="#7d7cff" /><stop offset="1" stopColor="#3b3aa8" /></linearGradient>
        <linearGradient id="kr7p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffd0ea" /><stop offset=".45" stopColor="#ee6fb8" /><stop offset="1" stopColor="#8f2a6c" /></linearGradient>
        <linearGradient id="kr7h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".95" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
      </defs>
      {/* back halves first, then the front halves so the rings interlock */}
      <circle cx="23" cy="22" r="14" fill="none" stroke="url(#kr7b)" strokeWidth="7" />
      <circle cx="41" cy="22" r="14" fill="none" stroke="url(#kr7p)" strokeWidth="7" />
      <path d="M23 8a14 14 0 0 1 9.5 3.7" fill="none" stroke="url(#kr7b)" strokeWidth="7" />
      <path d="M41 36a14 14 0 0 1-9.5-3.7" fill="none" stroke="url(#kr7p)" strokeWidth="7" />
      <path d="M13 15.5a14 14 0 0 1 13-7" fill="none" stroke="url(#kr7h)" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M33 13a14 14 0 0 1 14-4.2" fill="none" stroke="url(#kr7h)" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
