const paths = {
  user: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2c0-3 3-5 8-5s8 2 8 5v2",
  lock: "M7 10V7a5 5 0 0 1 10 0v3M6 10h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2ZM12 15v2",
  eye: "M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  eyeOff: "M3 3l18 18M9 5.5A10 10 0 0 1 12 5c7 0 10 7 10 7s-.7 1.8-2.8 3.8M6 7c-3 2-4 5-4 5s3 7 10 7a10 10 0 0 0 5-1M10 10a3 3 0 0 0 4 4",
  arrow: "M4 12h16m-7-7 7 7-7 7",
  shield: "M12 2 3.5 5v6c0 6 5 9 8.5 11 3.5-2 8.5-5 8.5-11V5ZM8.5 11.5l2.5 2.6 5-5",
  spark: "M10 4q0 9 8 9-8 0-8 9 0-9-8-9 8 0 8-9ZM19 2v6m-3-3h6",
  sun: "M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0",
  moon: "M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z",
  monitor: "M2 5q0-2 2-2h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2ZM12 17v4m-4 0h8",
  copy: "M9 11q0-2 2-2h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2ZM5 15H4q-2 0-2-2V4q0-2 2-2h9q2 0 2 2v1",
  check: "m4 12 5 5L20 6",
  reset: "M3 4v6h6M3 10a9 9 0 1 1 1 7",
};

export function Icon({ name, size = 18 }: { name: keyof typeof paths; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name]} />
  </svg>;
}
