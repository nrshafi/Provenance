const lines = {
  timeline: "M5 3v18M5 6h15M5 12h10M5 18h13M3 6h2M3 12h2M3 18h2",
  lineage: "M15 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM8 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM22 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM12 8v4M5 16v-2q0-2 2-2h10q2 0 2 2v2",
  map: "M2.5 5.5 9 3l6 2.5L21.5 3v15.5L15 21l-6-2.5L2.5 21ZM9 3v15.5M15 5.5V21",
  grid: "M5 3h3q2 0 2 2v3q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM16 3h3q2 0 2 2v3q0 2-2 2h-3q-2 0-2-2V5q0-2 2-2ZM5 14h3q2 0 2 2v3q0 2-2 2H5q-2 0-2-2v-3q0-2 2-2ZM16 14h3q2 0 2 2v3q0 2-2 2h-3q-2 0-2-2v-3q0-2 2-2Z",
  paths: "M12 6Q8 3 2 4.5V19Q8 17.5 12 20Q16 17.5 22 19V4.5Q16 3 12 6V20",
  back: "M21 12H3m7-7-7 7 7 7",
  incoming: "M3 12h13m-5-5 5 5-5 5M21 5v14",
  outgoing: "M3 5v14M8 12h13m-5-5 5 5-5 5",
  plus: "M4 12h16M12 4v16",
  minus: "M4 12h16",
  reset: "M3 4v6h6M3.5 10a8.7 8.7 0 1 1 1 7",
  save: "M5 4Q5 2 7 2h10q2 0 2 2v18l-7-5-7 5z",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4",
  moon: "M21 15A10 10 0 0 1 9 3a10 10 0 0 0 12 12",
  search: "M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5",
  filters: "M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 1 4 0 2 2 0 1 1-4 0M13 17a2 2 0 1 1 4 0 2 2 0 1 1-4 0",
  pin: "M12 22Q4 14 4 10a8 8 0 1 1 16 0q0 4-8 12M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  compare: "M3 5h10v3H3zm6 6h12v3H9zm-6 6h13v3H3z",
  tree: "M12 7v14M12 12Q5 12 5 16M12 12Q19 12 19 16M14.5 4.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M7 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0M21 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  close: "M5 5l14 14M5 19 19 5",
  check: "M4 13l5 5L20 6",
  down: "M6 9l6 6 6-6",
};
export function Icon({
  name,
  size = 18,
  filled = false,
}: {
  name: keyof typeof lines;
  size?: number;
  filled?: boolean;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={size < 16 ? 2.1 : 1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={lines[name]} />
    </svg>
  );
}
