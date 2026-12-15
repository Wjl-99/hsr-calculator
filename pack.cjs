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
// Keep file:// builds usable and give each published script a stable cache key.
const { createHash } = require("node:crypto");
const html = fs
  .readFileSync("index.html", "utf8")
  .replace(/<script src="([^"]+)"/g, (_, src) => {
    if (!files.includes(src)) throw Error("Missing script: " + src);
    const body = fs.readFileSync("dist/" + src, "utf8").replace(/\r\n/g, "\n");
    const key = createHash("sha256").update(body).digest("hex").slice(0, 12);
    return `<script src="${src}?v=${key}"`;
  });
fs.writeFileSync("dist/index.html", html);
