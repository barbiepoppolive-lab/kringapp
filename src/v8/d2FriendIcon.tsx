/** Daily race friend icon, moved out of V8DailyRace (15 Dec) so the wallet can show it without loading the board. */
/** two-person friend icon (13 Dec audit): HALF = a friend joined with your link and passed the face check — left person filled blue,
 *  right person an outline only; FULL = that friend finished today's Daily set or earned the Rings — both people filled pink.
 *  Members with no new friend show no icon at all. */
export const FriendIcon = ({ half, full, label }: { half: boolean; full: boolean; label?: string }) => {
  const st = full ? 'full' : half ? 'half' : 'none';
  const l = full ? '#FF4FA3' : '#8F9BFF'; const r = full ? '#FF4FA3' : 'none'; const rs = full ? 'none' : '#8F9BFF';
  return (
    <svg className={`d2-fi ${st}`} viewBox="0 0 26 18" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} data-fi={st}>
      <circle cx="18" cy="5" r="3.4" fill={r} stroke={rs} strokeWidth="1.4" /><path d="M11.9 16.6c0-3.8 2.7-6 6.1-6s6.1 2.2 6.1 6z" fill={r} stroke={rs} strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="8" cy="5" r="3.6" fill={l} /><path d="M1.5 17c0-4 2.9-6.5 6.5-6.5s6.5 2.5 6.5 6.5z" fill={l} />
    </svg>
  );
};
