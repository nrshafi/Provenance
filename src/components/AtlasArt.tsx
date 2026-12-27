const lines = {
  timeline: "M2 12h5m10 0h5M4 9v6m16-6v6M12 3l5 9-5 9-5-9z",
  lineage: "M9 3h6v5H9zM3 16h6v5H3zm12 0h6v5h-6zM12 8v4m-6 4v-4h12v4",
  map: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20",
  grid: "M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z",
  paths: "M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14",
  save: "M5 4Q5 2 7 2h10q2 0 2 2v18l-7-5-7 5z",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4",
  moon: "M21 15A10 10 0 0 1 9 3a10 10 0 0 0 12 12",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6",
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
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={lines[name]} />
    </svg>
  );
}
