import { projectLatLng } from "../engine/world-map.ts";
import polygons from "./land-110m.json";

// Natural Earth 1:110m land, public domain. Polygon rings north of Antarctica,
// rounded to 0.001 degrees. Project them with the exact same transform as pins.
// Source: https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson
export const WORLD_LANDMASSES = polygons.map((rings, id) => ({
  id,
  d: rings.map((ring) => {
    const points = ring.map((point) => {
      const { x, y } = projectLatLng(point[1]!, point[0]!);
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    });
    return `M${points.join(" ")}Z`;
  }).join(""),
}));
