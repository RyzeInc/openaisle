import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { Avatar } from "../components/gamification/Avatar";

const outputPath = path.resolve(
  process.argv[2] ?? "docs/gamification/default-avatar.svg",
);

const markup = renderToStaticMarkup(
  <Avatar screenName="OpenAisle" size={720} />,
);

async function main() {
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${markup}\n`, "utf8");
  console.log(outputPath);
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
