import { memo } from "react";
import { PROPHET_MEDALLIONS } from "../svg/prophets/index.tsx";
import type { ProphetMedallionId } from "../../scripts/schema.ts";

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
const series = (n: number) => Array.from({ length: n }, (_, i) => i);
export function Seal({ id }: { id?: ProphetMedallionId }) {
  return (
    <span className="seal" dir={id ? "rtl" : undefined} lang={id ? "ar" : undefined}>
      <svg viewBox="-50 -50 100 100" fill="none" stroke="currentColor" aria-hidden="true">
        {id && <circle r="46" fill="currentColor" fillOpacity=".045" strokeOpacity=".42" />}
        {series(id ? 16 : 12).map((i) => (
          <path
            key={i}
            transform={`rotate(${i * (id ? 22.5 : 30)})`}
            d={id ? "M-14 -30L0 -44 14 -30M-6 -36L0 -30 6 -36" : "M0 -47L13 -18 0 -5 -13 -18Z"}
            strokeWidth={id ? 1 : 2.7}
          />
        ))}
        {id ? (
          <>
            <circle r="30" strokeOpacity=".65" />
            <text
              lang="ar"
              direction="rtl"
              y="9"
              stroke="none"
              fill="currentColor"
              fontFamily="var(--font-arabic)"
              fontSize={PROPHET_MEDALLIONS[id].fontScale * 78}
              textAnchor="middle"
            >
              {PROPHET_MEDALLIONS[id].arabic}
            </text>
          </>
        ) : (
          <circle r="7" fill="currentColor" />
        )}
      </svg>
    </span>
  );
}

// Deterministic terrain and stars keep the horizon still through search and theme changes.
function noise(i: number) {
  const x = Math.sin(i * 127.1 + 53) * 43758.5453;
  return x - Math.floor(x);
}
function ridge(layer: number) {
  return (
    "M0 240 " +
    series(1441)
      .map((x) => {
        const height = [130, 50, 24, 10, 5, 2].reduce((sum, scale) => {
          const t = x / scale + layer * 4000;
          const a = Math.floor(t);
          return sum + scale * ((1 - t) * noise(a) + t * noise(a + 1));
        }, 0);
        return `L${x} ${Math.round(163 + layer * 18 - height * 0.53)}`;
      })
      .join("") +
    " V240Z"
  );
}
export const Horizon = memo(function Horizon() {
  return (
    <svg className="horizon" aria-hidden="true" viewBox="0 0 1440 240" preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id="sky" cx="74%" cy="70%" r="60%" gradientTransform="translate(0 -1.4) scale(1 3)">
          <stop stopColor="#dea971" />
          <stop offset=".21" stopColor="#666183" />
          <stop offset=".55" stopColor="#293a5c" />
          <stop offset="1" stopColor="#0c1425" />
        </radialGradient>
        <linearGradient id="shade">
          <stop stopColor="#0b1323" />
          <stop offset=".55" stopColor="#0b1323" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="moon" x2="0" y2="1">
          <stop stopColor="#fff7d9" />
          <stop offset="1" stopColor="#ffc893" />
        </linearGradient>
        <filter id="grain">
          <feTurbulence baseFrequency=".65" numOctaves="3" stitchTiles="stitch" />
        </filter>
        <g id="tower">
          <path d="M-5 0l2-64-3-6h3v-18l3-19 3 19v18h3l-3 6 2 64z" />
          <path stroke="#efbd77" strokeWidth="1" d="M-4-70h8m-6-14v7m4 0v-7" />
        </g>
        <g id="dome">
          <path d="M-34 0v-35h5C-38-55-8-61 0-75 8-61 38-55 29-35h5V0Z" />
          <path stroke="currentColor" d="M0-74v-12" />
          <circle cy="-80" r="2" />
          <path
            fill="none"
            stroke="#ffd494"
            opacity=".24"
            d="M-29-35C-38-55-8-61 0-75Q-22-52-19-35h-10M-34-32h64"
          />
          {series(9).map((i) => (
            <path key={i} d={`M${i * 7 - 28} -16v-7q1-4 2 0v7`} fill="#ffcc85" opacity={noise(i)} />
          ))}
        </g>
      </defs>
      <rect width="1440" height="240" fill="url(#sky)" />
      <g fill="#ffe3aa">
        {series(260).map((i) => (
          <circle
            key={i}
            cx={noise(i) * 1440}
            cy={noise(i + 344) * 165}
            r={noise(i + 64) * 1.15}
            opacity={0.3 + noise(i + 54) * 0.7}
          />
        ))}
      </g>
      <g transform="translate(1010 94)">
        <g stroke="#ffe3ac" strokeWidth=".65" opacity=".57" fill="none">
          <circle r="76" />
          <circle r="81" strokeDasharray="1 4" />
          <circle r="115" />
          <circle r="173" />
          <ellipse rx="362" ry="63" transform="rotate(-12)" />
        </g>
        <circle r="51" fill="url(#moon)" />
        <circle r="56" fill="#ffddad" opacity=".1" />
        {[
          [-115, 0],
          [76, 0],
          [150, -86],
          [-280, 23],
          [251, -67],
          [-57, -50],
          [-385, -46],
        ].map(([x, y], i) => (
          <path
            key={i}
            className="star"
            transform={`translate(${x} ${y})`}
            style={{ animationDelay: `-${i * 0.76}s` }}
            fill="#ffe4aa"
            d="M0-9Q.5-.5 6 0Q.5.5 0 9Q-.5.5-6 0Q-.5-.5 0-9"
          />
        ))}
      </g>
      {["#666282", "#494e71", "#323e60", "#202e4c"].map((color, i) => (
        <path key={color} fill={color} d={ridge(i)} opacity=".86" />
      ))}
      {[0, 1, 2].map((layer) => (
        <g
          key={layer}
          fill={["#29324d", "#18243e", "#0b1428"][layer]}
          transform={`translate(0 ${layer * 19})`}
        >
          {series(100).map((i) => {
            const seed = i + 100 * layer,
              x = 510 + i * 10;
            const y =
              175 - 23 * noise(seed) - 13 * Math.sin(x * 0.027 + layer) + 24 * Math.cos((x - 965) * 0.011);
            return (
              <g key={i} transform={`translate(${x} ${y})`}>
                <rect width="22" height="108" />
                {i % 7 === 0 && (
                  <use href="#dome" transform={`translate(8 6) scale(${0.24 + 0.26 * noise(seed + 6)})`} />
                )}
                {i % 13 === 0 && <use href="#tower" transform={`scale(${0.32 + 0.38 * noise(seed + 31)})`} />}
                {series(5).map((k) => (
                  <rect
                    key={k}
                    x={noise(seed + k * 85) * 16}
                    y={noise(seed + k * 32) * 25 + 4}
                    width="1.6"
                    height="2.5"
                    fill="#ffcd82"
                    opacity={noise(seed + k) * 0.85}
                  />
                ))}
              </g>
            );
          })}
        </g>
      ))}
      <g fill="#0b1428" color="#0b1428" transform="translate(1198 190)">
        <use href="#tower" transform="translate(-77) scale(1.42)" />
        <use href="#tower" transform="translate(76) scale(1.42)" />
        <use href="#dome" transform="scale(1.62)" />
        <use href="#dome" transform="translate(-51 6) scale(.83)" />
        <use href="#dome" transform="translate(51 6) scale(.83)" />
        <path d="M-88-14H88V55H-88Z" />
      </g>
      <path d={ridge(5)} fill="#0a1222" />
      <rect width="1440" height="240" fill="url(#shade)" />
      <rect width="1440" height="240" filter="url(#grain)" opacity=".13" />
    </svg>
  );
});
