import { compileDataset } from "./compile-data.ts";
import homepage from "../src/index.html";

const port = Number.parseInt(process.env.PORT ?? "3000", 10);
const compiled = compileDataset(process.cwd());
const figureMap = new Map(compiled.figures.map((f) => [f.publicPath, f.json]));

const server = Bun.serve({
  port,
  development: true,
  routes: {
    "/": homepage,
    "/figure/*": homepage,
    "/data/manifest.json": () =>
      new Response(compiled.manifestJson, {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        },
      }),
    [compiled.manifest.indexPath]: () =>
      new Response(compiled.indexJson, {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        },
      }),
  },
  fetch(req) {
    const url = new URL(req.url);
    const figureJson = figureMap.get(url.pathname);
    if (figureJson) {
      return new Response(figureJson, {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }
    return new Response("Not found", { status: 404 });
  },
});

console.log(`Provenance dev server running at http://localhost:${server.port} (${compiled.stats.total} figures)`);
