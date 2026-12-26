import { mkdir, readFile, writeFile } from "node:fs/promises";
import { build } from "esbuild";

import { BEAN_ASSETS } from "@/lib/beanReferences";
import { thumbnail } from "./thumbnail";

async function main() {
  const { outputFiles } = await build({
    entryPoints: ["scripts/bean-studio/studio.tsx"],
    bundle: true,
    platform: "browser",
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    minify: true,
    write: false,
  });
  const css = await readFile("scripts/bean-studio/studio.css", "utf8");
  const thumbnails: Record<string, string> = {};
  // Bake the gallery once. Only the active comparison needs live SVG in the DOM.
  for (const asset of BEAN_ASSETS) {
    const image = await thumbnail(asset, 152).webp({ quality: 87 }).toBuffer();
    thumbnails[asset.id] = `data:image/webp;base64,${image.toString("base64")}`;
  }
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
  <title>Bean Asset Factory · OpenAisle</title>
  <style>${css}</style>
</head>
<body>
  <div id="studio"></div>
  <noscript>Enable JavaScript to review Bean artwork.</noscript>
  <script id="thumbnails" type="application/json">${JSON.stringify(thumbnails).replaceAll("<", "\\u003c")}</script>
  <script>${outputFiles[0].text.replace(/<\/script/gi, "<\\/script")}</script>
</body>
</html>`;
  await mkdir("out", { recursive: true });
  await writeFile("out/bean-studio.html", html);
  console.log(`Built out/bean-studio.html with ${BEAN_ASSETS.length} assets.`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
