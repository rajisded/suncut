import { build } from "esbuild";
import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from "node:fs";
mkdirSync("docs", { recursive: true });
await build({
  entryPoints: ["app.js"],
  bundle: true,
  minify: true,
  outfile: "docs/app.js",
  legalComments: "inline",
});
for (const f of ["index.html", "style.css"]) copyFileSync(f, "docs/" + f);
const fonts = ["@fontsource-variable/manrope", "@fontsource/ibm-plex-mono"];
for (const [i, f] of fonts.entries())
  copyFileSync(
    "node_modules/" +
      f +
      "/files/" +
      ["manrope-latin-wght-normal", "ibm-plex-mono-latin-500-normal"][i] +
      ".woff2",
    "docs/" + ["sans", "mono"][i] + ".woff2",
  );
writeFileSync(
  "docs/NOTICE.txt",
  ["three", "suncalc", "luxon", ...fonts]
    .map(
      (f) =>
        f +
        "\n" +
        readFileSync(
          "node_modules/" + f + "/LICENSE" + (f === "luxon" ? ".md" : ""),
          "utf8",
        ),
    )
    .join("\n\n"),
);
