import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import { readFile, readdir } from "node:fs/promises";
const db = new DatabaseSync(process.env.EDU_DB || "eduai.sqlite"),
  rand = () => randomBytes(32).toString("hex"),
  hash = (v) => createHash("sha256").update(v).digest("hex");
db.exec(
  "CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY,salt TEXT,password BLOB); CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,name TEXT,expires INTEGER); CREATE TABLE IF NOT EXISTS files(owner TEXT,path TEXT,data BLOB,PRIMARY KEY(owner,path))",
);
const assets = await readdir("src"),
  attempts = new Map();
createServer(async (req, res) => {
  let path = req.url.split("?")[0],
    method = req.method;
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  function send(status, obj) {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(obj));
  }
  try {
    if (!path.startsWith("/api/")) {
      let f = path === "/" ? "index.html" : path.slice(1);
      if (!assets.includes(f)) return send(404, {});
      res.setHeader(
        "Content-Type",
        {
          html: "text/html",
          js: "application/javascript",
          mjs: "application/javascript",
          png: "image/png",
          css: "text/css",
          woff2: "font/woff2",
        }[f.split(".").pop()] || "text/plain",
      );
      return res.end(await readFile("src/" + f));
    }
    if (
      req.headers["x-edu"] !== "1" ||
      (req.headers.origin &&
        new URL(req.headers.origin).host !== req.headers.host)
    )
      return send(403, { error: "Invalid origin" });
    const token = hash(
      req.headers.cookie?.match(/(?:^|; *)edu=([a-f0-9]{64})/)?.[1] || "",
    );
    let user = db
      .prepare("SELECT name FROM sessions WHERE token=? AND expires>?")
      .get(token, Date.now())?.name;
    if (path === "/api/me") return send(200, { user, local: true, cookieAuth: true });
    async function body(max) {
      let chunks = [],
        size = 0;
      for await (const b of req) {
        if ((size += b.length) > max) throw Error("size");
        chunks.push(b);
      }
      return Buffer.concat(chunks);
    }
    if (method === "POST" && ["/api/signup", "/api/login"].includes(path)) {
      let ip = req.socket.remoteAddress,
        now = Date.now(),
        hits = (attempts.get(ip) || []).filter((n) => now - n < 60000);
      if (hits.length >= 12)
        return send(429, { error: "Please wait one minute." });
      attempts.set(ip, [...hits, now]);
      let { name, password } = JSON.parse(await body(2048));
      name = name.trim().toLowerCase();
      if (
        !/^[a-z0-9_-]{3,32}$/.test(name) ||
        typeof password !== "string" ||
        password.length < 12 ||
        password.length > 128
      )
        return send(400, {
          error:
            "Use a 3–32 character username (letters, numbers, _ or -) and a 12–128 character password.",
        });
      let row = db.prepare("SELECT * FROM users WHERE name=?").get(name),
        salt = row?.salt || rand(),
        derived = await promisify(scrypt)(password, salt, 64, {
          N: 131072,
          r: 8,
          p: 1,
          maxmem: 160 * 1024 * 1024,
        });
      if (path === "/api/signup") {
        if (
          !db
            .prepare("INSERT OR IGNORE INTO users VALUES(?,?,?)")
            .run(name, salt, derived).changes
        )
          return send(409, { error: "Username already taken." });
      } else if (!row || !timingSafeEqual(row.password, derived))
        return send(401, { error: "Incorrect username or password." });
      let sid = rand();
      db.prepare("DELETE FROM sessions WHERE expires<=? OR token=?").run(
        now,
        token,
      );
      db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
        hash(sid),
        name,
        now + 86400000,
      );
      res.setHeader(
        "Set-Cookie",
        "edu=" +
          sid +
          "; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400" +
          (process.env.HTTPS_ONLY ? "; Secure" : ""),
      );
      return send(200, { user: name });
    }
    if (!user) return send(401, { error: "Sign in again." });
    if (path === "/api/logout") {
      db.prepare("DELETE FROM sessions WHERE token=?").run(token);
      return send(200, {});
    }
    if (
      !/^\/api\/(state|pdf\/\d+)$/.test(path) ||
      req.headers["x-account"] !== user
    )
      return send(403, {});
    if (method === "PUT") {
      let data = await body(path.endsWith("state") ? 5000000 : 12582912);
      db.prepare("INSERT OR REPLACE INTO files VALUES(?,?,?)").run(
        user,
        path,
        data,
      );
      return send(200, {});
    }
    if (method === "DELETE") {
      db.prepare("DELETE FROM files WHERE owner=? AND path=?").run(user, path);
      return send(200, {});
    }
    let file = db
      .prepare("SELECT data FROM files WHERE owner=? AND path=?")
      .get(user, path);
    if (!file) return send(404, {});
    res.setHeader(
      "Content-Type",
      path.endsWith("state") ? "application/json" : "application/pdf",
    );
    res.end(file.data);
  } catch (e) {
    send(400, {
      error: e.message === "size" ? "File too large" : "Request failed.",
    });
  }
}).listen(Number(process.env.PORT || 8000), "127.0.0.1", () =>
  console.log("EduAi ready on localhost"),
);
