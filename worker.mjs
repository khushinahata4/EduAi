export default {
  async fetch(req, env) {
    let path = new URL(req.url).pathname,
      headers = {
        "Cache-Control": "private,no-store",
        "X-Content-Type-Options": "nosniff",
      };
    if (!path.startsWith("/api/")) {
      let f = path === "/" ? "index.html" : path.slice(1);
      if (!Object.hasOwn(files, f)) return new Response(null, { status: 404 });
      headers["Content-Type"] =
        {
          html: "text/html",
          js: "application/javascript",
          mjs: "application/javascript",
          css: "text/css",
          png: "image/png",
          woff2: "font/woff2",
        }[f.split(".").pop()] || "text/plain";
      return new Response(
        Uint8Array.from(atob(files[f]), (c) => c.charCodeAt(0)),
        { headers },
      );
    }
    let reply = (obj, status = 200) => Response.json(obj, { status, headers });
    if (req.headers.get("x-edu") !== "1") return reply({}, 403);
    const bucket = env.BUCKET,
      enc = new TextEncoder(),
      now = Date.now();
    const hex = (buf) =>
      Array.from(new Uint8Array(buf), (x) =>
        x.toString(16).padStart(2, "0"),
      ).join("");
    const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
    const digest = async (s) =>
      hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
    const read = async (k) => await (await bucket.get(k))?.json();
    const put = (k, v, options) => bucket.put(k, JSON.stringify(v), options);
    const fail = () => reply({ error: "Incorrect username or password." }, 401);
    const limited = () =>
      reply({ error: "Too many attempts. Try again in a minute." }, 429);
    async function allowed(id, max) {
      let k = "edu/rate/" + (await digest(id)),
        r = await bucket.get(k),
        data = r ? await r.json() : null;
      if (!data || now >= data.until) data = { count: 0, until: now + 60000 };
      if (++data.count > max) return false;
      return !!(await put(k, data, {
        onlyIf: r ? { etagMatches: r.etag } : { etagDoesNotMatch: "*" },
      }));
    }
    if (path === "/api/signup" || path === "/api/login") {
      if (
        req.method !== "POST" ||
        Number(req.headers.get("content-length")) > 2048
      )
        return reply({}, 400);
      let { name, password } = (await req.json().catch(() => ({}))) || {};
      if (
        typeof name !== "string" ||
        !/^[a-z0-9_-]{3,32}$/.test(name) ||
        typeof password !== "string" ||
        !/^[a-f0-9]{64}$/.test(password)
      )
        return reply({ error: "Check your username and password." }, 400);
      let signup = path === "/api/signup",
        ip = req.headers.get("cf-connecting-ip");
      if (ip && !(await allowed("ip:" + ip, 30))) return limited();
      if (!(await allowed("account:" + name, 10))) return limited();
      let pathKey = "edu/users/" + name,
        record = await read(pathKey);
      let salt = record?.salt || random();
      let key = await crypto.subtle.importKey(
        "raw",
        enc.encode(password),
        "PBKDF2",
        false,
        ["deriveBits"],
      );
      let verifier = hex(
        await crypto.subtle.deriveBits(
          {
            name: "PBKDF2",
            salt: enc.encode(salt),
            hash: "SHA-256",
            iterations: 100000,
          },
          key,
          256,
        ),
      );
      if (signup) {
        record = { id: random(), salt, verifier };
        if (
          !(await put(pathKey, record, { onlyIf: { etagDoesNotMatch: "*" } }))
        )
          return reply({ error: "Username already taken." }, 409);
      } else {
        if (!record) return fail();
        let diff = 0;
        for (let i = 0; i < 64; i++)
          diff |= record.verifier.charCodeAt(i) ^ verifier.charCodeAt(i);
        if (diff) return fail();
      }
      let token = random();
      await put("edu/sessions/" + (await digest(token)), {
        name,
        id: record.id,
        expires: now + 86400000,
      });
      return reply({ token });
    }
    let token = req.headers.get("x-edu-session") || "",
      sessionKey = "edu/sessions/" + (await digest(token));
    let session = token.length === 64 ? await read(sessionKey) : null;
    if (session && session.expires <= now) {
      await bucket.delete(sessionKey);
      session = null;
    }
    if (path === "/api/me") return reply({ user: session?.name, local: true });
    if (!session || session.name !== req.headers.get("x-account"))
      return reply({ error: "Please sign in again." }, 401);
    if (path === "/api/logout" && req.method === "POST") {
      await bucket.delete(sessionKey);
      return reply({});
    }
    let user = session.id;
    if (!/^\/api\/(state|pdf\/\d+)$/.test(path)) return reply({}, 404);
    let k = "edu/files/" + user + path,
      state = path.endsWith("state");
    if (req.method === "PUT") {
      let limit = state ? 5000000 : 12582912;
      if (Number(req.headers.get("content-length")) > limit)
        return reply({ error: "File too large." }, 413);
      if (!state) {
        let list = await bucket.list({
          prefix: "edu/files/" + user + "/api/pdf/",
          limit: 101,
        });
        if (list.objects.length >= 100)
          return reply({ error: "Library full. Remove a PDF first." }, 413);
      }
      let body = await req.arrayBuffer();
      if (body.byteLength > limit)
        return reply({ error: "File too large." }, 413);
      await env.BUCKET.put(k, body);
      return reply({});
    }
    if (req.method === "DELETE") {
      await env.BUCKET.delete(k);
      return reply({});
    }
    let x = await env.BUCKET.get(k);
    if (!x) return reply({}, 404);
    headers["Content-Type"] = state ? "application/json" : "application/pdf";
    return new Response(x.body, { headers });
  },
};
