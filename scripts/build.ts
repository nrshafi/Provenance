import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import tailwind from "bun-plugin-tailwind";
import { compileDataset, sha256Short } from "./compile-data.ts";
import { lintDataset } from "./lint-data.ts";

const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
  <rect width="64" height="64" rx="14" fill="#0F141B"/>
  <rect x="17" y="17" width="30" height="30" rx="1" stroke="#D6A856" stroke-width="2.5"/>
  <rect x="17" y="17" width="30" height="30" rx="1" transform="rotate(45 32 32)" stroke="#D6A856" stroke-width="2.5"/>
  <circle cx="32" cy="32" r="7" stroke="#EDF0F4" stroke-width="2"/>
  <circle cx="32" cy="32" r="2.2" fill="#D6A856"/>
</svg>
`;

function cssLooksCompiled(distDir: string): boolean {
  const files = readdirSync(distDir).filter((f) => f.endsWith(".css"));
  if (files.length === 0) return false;
  return files.some((f) => {
    const content = readFileSync(path.join(distDir, f), "utf8");
    const hasRawImport = content.includes('@import "tailwindcss"') || content.includes("@import 'tailwindcss'");
    return !hasRawImport && content.length > 4000 && content.includes("--bg-canvas");
  });
}

function normalizeRootAssetPaths(html: string): string {
  return html
    .replaceAll('src="./', 'src="/')
    .replaceAll("src='./", "src='/")
    .replaceAll('href="./', 'href="/')
    .replaceAll("href='./", "href='/");
}

function collectFilesRecursive(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...collectFilesRecursive(full));
    } else {
      out.push(full);
    }
  }
  return out;
}

async function bundleFrontend(rootDir: string, distDir: string): Promise<"bun-plugin-tailwind" | "@tailwindcss/cli"> {
  const indexEntry = path.join(rootDir, "src", "index.html");
  const buildResult = await Bun.build({
    entrypoints: [indexEntry],
    outdir: distDir,
    target: "browser",
    minify: true,
    splitting: false,
    publicPath: "/",
    naming: {
      entry: "[name]-[hash].[ext]",
      chunk: "[name]-[hash].[ext]",
      asset: "[name]-[hash].[ext]",
    },
    plugins: [tailwind],
  });

  if (buildResult.success && cssLooksCompiled(distDir)) {
    const htmlOut = buildResult.outputs.find((o) => o.path.endsWith(".html"));
    const finalHtmlPath = path.join(distDir, "index.html");
    if (htmlOut && path.resolve(htmlOut.path) !== path.resolve(finalHtmlPath)) {
      writeFileSync(finalHtmlPath, readFileSync(htmlOut.path, "utf8"), "utf8");
      rmSync(htmlOut.path, { force: true });
    }
    return "bun-plugin-tailwind";
  }

  console.warn("[WARN] bun-plugin-tailwind did not emit compiled Tailwind v4 CSS; falling back to @tailwindcss/cli.");
  const compiledCssPath = path.join(rootDir, "src", "styles", ".compiled.css");
  const cliResult = Bun.spawnSync(
    ["bunx", "@tailwindcss/cli", "-i", "./src/styles/app.css", "-o", compiledCssPath, "--minify"],
    { cwd: rootDir, stdout: "inherit", stderr: "inherit" }
  );
  if (cliResult.exitCode !== 0) {
    throw new Error("@tailwindcss/cli fallback failed.");
  }

  // Clean previous JS/CSS/HTML outputs before re-bundling
  for (const entry of readdirSync(distDir)) {
    if (entry !== "data") {
      rmSync(path.join(distDir, entry), { recursive: true, force: true });
    }
  }

  const rawHtml = readFileSync(indexEntry, "utf8");
  const tempHtmlPath = path.join(rootDir, "src", ".build-index.html");
  const patchedHtml = rawHtml.replace("./styles/app.css", "./styles/.compiled.css");
  writeFileSync(tempHtmlPath, patchedHtml, "utf8");

  try {
    const fallbackBuild = await Bun.build({
      entrypoints: [tempHtmlPath],
      outdir: distDir,
      target: "browser",
      minify: true,
      splitting: false,
      publicPath: "/",
      naming: {
        entry: "[name]-[hash].[ext]",
        chunk: "[name]-[hash].[ext]",
        asset: "[name]-[hash].[ext]",
      },
    });
    if (!fallbackBuild.success) {
      throw new Error(`Fallback Bun.build failed: ${JSON.stringify(fallbackBuild.logs)}`);
    }
    const htmlOut = fallbackBuild.outputs.find((o) => o.path.endsWith(".html"));
    const finalDistHtml = path.join(distDir, "index.html");
    if (htmlOut && path.resolve(htmlOut.path) !== path.resolve(finalDistHtml)) {
      writeFileSync(finalDistHtml, readFileSync(htmlOut.path, "utf8"), "utf8");
      rmSync(htmlOut.path, { force: true });
    }
  } finally {
    if (existsSync(tempHtmlPath)) rmSync(tempHtmlPath, { force: true });
    if (existsSync(compiledCssPath)) rmSync(compiledCssPath, { force: true });
  }

  return "@tailwindcss/cli";
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function runBuild(): Promise<void> {
  const rootDir = process.cwd();
  const distDir = path.join(rootDir, "dist");

  console.log("[1/6] Running data citation & chronology linter...");
  const lint = lintDataset({ rootDir });
  if (!lint.ok) {
    console.error(`[FAIL] Linter aborted build with ${lint.errors.length} error(s):`);
    for (const err of lint.errors) {
      console.error(`  - [${err.rule}] ${err.file}: ${err.message}`);
    }
    process.exit(1);
  }
  console.log(
    `[OK] Linted ${lint.stats.total} records (${lint.stats.verified} primary_verified, ${lint.stats.pending} seeded_pending).`
  );

  console.log("[2/6] Running automated test suite (bun test)...");
  const testRun = Bun.spawnSync(["bun", "test"], {
    cwd: rootDir,
    stdout: "inherit",
    stderr: "inherit",
  });
  if (testRun.exitCode !== 0) {
    console.error("[FAIL] Tests failed. Aborting production build.");
    process.exit(1);
  }

  console.log("[3/6] Compiling split content-hashed dataset...");
  if (existsSync(distDir)) {
    rmSync(distDir, { recursive: true, force: true });
  }
  const figuresDir = path.join(distDir, "data", "figures");
  mkdirSync(figuresDir, { recursive: true });

  const compiled = compileDataset(rootDir);
  writeFileSync(path.join(distDir, "data", compiled.indexFileName), compiled.indexJson, "utf8");
  writeFileSync(path.join(distDir, "data", "manifest.json"), compiled.manifestJson, "utf8");
  for (const fig of compiled.figures) {
    writeFileSync(path.join(figuresDir, fig.fileName), fig.json, "utf8");
  }
  console.log(
    `[OK] Emitted /data/${compiled.indexFileName} (${formatBytes(Buffer.byteLength(compiled.indexJson))}) and ${compiled.figures.length} per-figure JSON file(s).`
  );

  console.log("[4/6] Bundling src/index.html with Bun.build...");
  const tailwindMode = await bundleFrontend(rootDir, distDir);
  console.log(`[OK] Bundled frontend using ${tailwindMode}.`);

  console.log("[5/6] Emitting content-hashed SVG icon and normalizing root-absolute HTML paths...");
  const faviconHash = sha256Short(FAVICON_SVG);
  const faviconName = `provenance-mark.${faviconHash}.svg`;
  writeFileSync(path.join(distDir, faviconName), FAVICON_SVG, "utf8");

  const distHtmlPath = path.join(distDir, "index.html");
  let html = normalizeRootAssetPaths(readFileSync(distHtmlPath, "utf8"));
  if (!html.includes('rel="icon"')) {
    html = html.replace(
      "</head>",
      `  <link rel="icon" type="image/svg+xml" href="/${faviconName}" />\n  </head>`
    );
  } else {
    html = html.replace(/href="[^"]*provenance-mark[^"]*\.svg"/, `href="/${faviconName}"`);
  }
  writeFileSync(distHtmlPath, html, "utf8");

  // Guard: verify compiled HTML references only root-absolute local assets
  if (html.includes('src="./') || html.includes('href="./')) {
    throw new Error("dist/index.html still contains relative ./ asset references.");
  }

  console.log("[6/6] Writing Cloudflare Pages _redirects and _headers...");
  const redirects = "/* /index.html 200\n";
  const headers = [
    "/index.html",
    "  Cache-Control: public, max-age=0, must-revalidate",
    "  X-Content-Type-Options: nosniff",
    "  Referrer-Policy: strict-origin-when-cross-origin",
    "",
    "/data/manifest.json",
    "  Cache-Control: public, max-age=0, must-revalidate",
    "",
    "/data/index.*",
    "  Cache-Control: public, max-age=31536000, immutable",
    "",
    "/data/figures/*",
    "  Cache-Control: public, max-age=31536000, immutable",
    "",
    "/*.js",
    "  Cache-Control: public, max-age=31536000, immutable",
    "",
    "/*.css",
    "  Cache-Control: public, max-age=31536000, immutable",
    "",
    "/*.svg",
    "  Cache-Control: public, max-age=31536000, immutable",
    "",
    "/*.woff2",
    "  Cache-Control: public, max-age=31536000, immutable",
    "",
    "/assets/*",
    "  Cache-Control: public, max-age=31536000, immutable",
    "",
  ].join("\n");

  writeFileSync(path.join(distDir, "_redirects"), redirects, "utf8");
  writeFileSync(path.join(distDir, "_headers"), headers, "utf8");

  const allFiles = collectFilesRecursive(distDir);
  const totalBytes = allFiles.reduce((sum, f) => sum + statSync(f).size, 0);
  console.log(
    `[DONE] Production build complete: ${allFiles.length} files, ${formatBytes(totalBytes)} total in ./dist (Tailwind: ${tailwindMode}).`
  );
}

await runBuild();
