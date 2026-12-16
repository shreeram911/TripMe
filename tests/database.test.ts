import { PGlite } from "@electric-sql/pglite";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
test("Postgres grants, isolation, versions and membership", async () => {
  const db = new PGlite();
  const [owner, viewer, editor, stranger, id] = Array.from({ length: 5 }, () =>
    crypto.randomUUID(),
  );
  try {
    await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values ('${owner}'),('${viewer}'),('${editor}'),('${stranger}');
create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
create function auth.jwt() returns jsonb language sql as $$select current_setting('test.jwt')::jsonb$$;
grant usage on schema auth to authenticated;create publication supabase_realtime;set test.jwt='{}';`);
    for (const f of readdirSync("supabase/migrations"))
      await db.exec(readFileSync("supabase/migrations/" + f, "utf8"));
    await db.exec("set role anon");
    await assert.rejects(db.query("select * from trips"));
    await db.exec(
      `reset role;set role authenticated; set test.uid='${owner}';insert into trips(id,payload) values('${id}','{}');insert into members(trip_id,user_id,role) values('${id}','${viewer}','viewer'),('${id}','${editor}','editor');set test.uid='${stranger}'`,
    );
    assert.equal((await db.query("select * from trips")).rows.length, 0);
    await assert.rejects(
      db.query(
        `insert into members(trip_id,user_id,role) values('${id}','${viewer}','editor')`,
      ),
    );
    await db.exec(`set test.uid='${viewer}'`);
    assert.equal((await db.query("select * from trips")).rows.length, 1);
    assert.equal(
      (await db.query("update trips set payload='{}' returning id")).rows
        .length,
      0,
    );
    await db.exec(`set test.uid='${editor}'`);
    assert.deepEqual(
      (
        await db.query(
          "update trips set payload='{}' where version=1 returning version",
        )
      ).rows,
      [{ version: 2 }],
    );
    assert.equal(
      (
        await db.query(
          "update trips set payload='{}' where version=1 returning version",
        )
      ).rows.length,
      0,
    );
    assert.equal(
      (await db.query("delete from trips returning id")).rows.length,
      0,
    );
    await db.exec("insert into feedback(body) values('report')");
    assert.equal((await db.query("select * from feedback")).rows.length, 0);
    await db.exec(`set test.jwt='{"app_metadata":{"role":"admin"}}'`);
    assert.equal((await db.query("select * from feedback")).rows.length, 1);
  } finally {
    await db.close();
  }
});
