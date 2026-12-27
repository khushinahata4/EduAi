import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
test("account isolation, persistence and logout", async (t) => {
  const s = spawn(process.execPath, ["server.mjs"], {
    env: { ...process.env, PORT: 18181, EDU_DB: ":memory:" },
  });
  t.after(() => s.kill());
  await once(s.stdout, "data");
  let request = (path, method = "GET", cookie = "", user = "", body) =>
    fetch("http://127.0.0.1:18181/api/" + path, {
      method,
      headers: { cookie, "X-Edu": "1", "X-Account": user },
      body,
    });
  const auth = async (name, path = "signup") => {
    let r = await request(
      path,
      "POST",
      "",
      "",
      JSON.stringify({ name, password: "local-test-password" }),
    );
    assert.equal(r.status, 200);
    return r.headers.get("set-cookie").split(";")[0];
  };
  let a = await auth("student1"),
    b = await auth("student2");
  assert.equal((await request("state")).status, 401);
  for (let path of ["pdf/12", "state"]) {
    assert.equal((await request(path, "PUT", a, "student1", "{}")).status, 200);
    assert.equal((await request(path, "GET", b, "student2")).status, 404);
    assert.equal((await request(path, "GET", b, "student1")).status, 403);
  }
  await request("logout", "POST", a);
  assert.equal((await request("pdf/12", "GET", a, "student1")).status, 401);
  a = await auth("student1", "login");
  assert.equal(
    await (await request("pdf/12", "GET", a, "student1")).text(),
    "{}",
  );
  await request("pdf/12", "DELETE", a, "student1");
  assert.equal((await request("pdf/12", "GET", a, "student1")).status, 404);
});
