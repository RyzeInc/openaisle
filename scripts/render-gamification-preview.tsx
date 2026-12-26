import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup as render } from "react-dom/server";

import {
  BADGE_ART_REGISTRY,
  BadgeArt,
  type BadgeState,
} from "../components/gamification/BadgeArt";
import { Avatar } from "../components/gamification/Avatar";
import { BEAN_OUTFITS } from "../lib/beanAvatar";

/** Each picture is rendered alone, so ids need a prefix to stay unique on the board. */
let pictures = 0;
const renderToStaticMarkup = (art: React.ReactElement) => render(art, { identifierPrefix: `p${pictures++}` });

const WIDTH = 1536;
const HEIGHT = 1024;

function escapeText(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function label(
  value: string,
  x: number,
  y: number,
  options: { size?: number; weight?: number; anchor?: "start" | "middle" } = {},
) {
  return `<text x="${x}" y="${y}" fill="#25231F" font-family="system-ui, -apple-system, sans-serif" font-size="${options.size ?? 15}" font-weight="${options.weight ?? 650}" text-anchor="${options.anchor ?? "middle"}">${escapeText(value)}</text>`;
}

function placeSvg(markup: string, left: number, top: number) {
  return markup.replace("<svg ", `<svg x="${left}" y="${top}" `);
}

const labels: string[] = [
  label("OpenAisle vector validation", 56, 58, { size: 30, weight: 850, anchor: "start" }),
  label("ALL BADGES · 56 PX", 56, 92, { size: 12, weight: 800, anchor: "start" }),
  label("STATE GRAMMAR", 56, 292, { size: 12, weight: 800, anchor: "start" }),
  label("AVATAR SCALE", 56, 506, { size: 12, weight: 800, anchor: "start" }),
  label("OUTFITS · 64 PX", 56, 720, { size: 12, weight: 800, anchor: "start" }),
];

const composites: string[] = [];
const badgeEntries = Object.values(BADGE_ART_REGISTRY);

badgeEntries.forEach((badge, index) => {
  const x = 54 + index * 134;
  const y = 112;
  composites.push(
    placeSvg(
      renderToStaticMarkup(
        <BadgeArt slug={badge.slug} state="unlocked" size={72} title="" />,
      ),
      x + 24,
      y,
    ),
  );
  labels.push(label(badge.name, x + 60, y + 96, { size: 12 }));
});

const states: BadgeState[] = [
  "locked",
  "unlocked",
  "featured",
  "miniature",
  "celebration",
];

states.forEach((state, index) => {
  const x = 68 + index * 190;
  composites.push(
    placeSvg(
      renderToStaticMarkup(
        <BadgeArt
          slug="price_hunter"
          state={state}
          size={state === "miniature" ? 48 : 82}
          title=""
        />,
      ),
      x + (state === "miniature" ? 17 : 0),
      state === "miniature" ? 338 : 321,
    ),
  );
  labels.push(label(state.toUpperCase(), x + 41, 428, { size: 12 }));
});

[32, 40, 56, 64].forEach((size, index) => {
  const x = 70 + index * 150;
  composites.push(
    placeSvg(
      renderToStaticMarkup(
        <Avatar
          screenName="Sunny Huckle Sprout"
          size={size}
        />,
      ),
      x + Math.round((72 - size) / 2),
      550 + Math.round((72 - size) / 2),
    ),
  );
  labels.push(label(`${size} PX`, x + 36, 650, { size: 12 }));
});

BEAN_OUTFITS.forEach(([name, look], index) => {
  const x = 54 + (index % 8) * 178;
  const y = 750 + Math.floor(index / 8) * 116;
  composites.push(
    placeSvg(
      renderToStaticMarkup(
        <Avatar screenName={name} avatar={{ look, background: index + 2 }} size={64} />,
      ),
      x + 41,
      y,
    ),
  );
  labels.push(label(name, x + 73, y + 78, { size: 11 }));
});

const baseSvg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
    <rect width="${WIDTH}" height="${HEIGHT}" fill="#F4EFE6"/>
    <rect x="30" y="24" width="${WIDTH - 60}" height="${HEIGHT - 48}" rx="34" fill="#FFFDF8" stroke="#DED5C8" stroke-width="2"/>
    <path d="M54 264H1482M54 478H1482M54 692H1482" stroke="#D8CDBE" stroke-width="1.5" stroke-dasharray="7 8"/>
    ${labels.join("\n")}
    ${composites.join("\n")}
  </svg>
`;

const outputPath = path.resolve(
  process.argv[2] ?? "docs/gamification/vector-validation.svg",
);

async function main() {
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, baseSvg, "utf8");
  console.log(outputPath);
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
