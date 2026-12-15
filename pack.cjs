const fs = require("node:fs");
const files = [
  "index.html",
  "data.js",
  "engine.js",
  "stages.js",
  "skills.js",
  "app.js",
  "reference.js",
];
fs.mkdirSync("dist", { recursive: true });
for (const file of fs.readdirSync("dist"))
  if (!files.includes(file)) throw Error("Unexpected file in dist: " + file);
for (const file of files) fs.copyFileSync(file, "dist/" + file);
for (const [, src] of fs
  .readFileSync("dist/index.html", "utf8")
  .matchAll(/<script src="([^"]+)"/g))
  if (!files.includes(src)) throw Error("Missing script: " + src);
