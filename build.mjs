import fs from "node:fs";
const files = Object.fromEntries(
  fs.readdirSync("src").map((f) => [f, fs.readFileSync("src/" + f, "base64")]),
);
fs.mkdirSync("dist/server", { recursive: true });
fs.mkdirSync("dist/.openai", { recursive: true });
fs.copyFileSync(
  fs.existsSync(".openai/hosting.json")
    ? ".openai/hosting.json"
    : ".openai/hosting.example.json",
  "dist/.openai/hosting.json",
);
fs.writeFileSync(
  "dist/server/index.js",
  "const files=" +
    JSON.stringify(files) +
    ";\n" +
    fs.readFileSync("worker.mjs", "utf8"),
);
