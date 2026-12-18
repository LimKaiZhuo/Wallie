import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const out = await build({
  entryPoints: ["tests/preview.tsx"],
  minify: true,
  write: false,
  bundle: true,
  define: { "process.env.NODE_ENV": '"production"' },
  jsx: "automatic",
  format: "iife",
});
const code = out.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const styles = readFileSync("app/globals.css", "utf8").replace(
  "/harbour.png",
  "data:image/png;base64," +
    readFileSync("public/harbour.png").toString("base64"),
);
const page =
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; connect-src \'none\'; form-action \'none\'"><title>Wallie · Sample wallet</title><style>' +
  styles +
  '</style></head><body><div id="root"></div><script>' +
  code +
  "</script></body></html>";
const template = readFileSync("scripts/preview.html", "utf8").replace(
  "/*CONTENT*/",
  () => JSON.stringify(page).replaceAll("<", "\\u003c"),
);
mkdirSync("outputs", { recursive: true });
writeFileSync("outputs/Wallie-preview.html", template);
