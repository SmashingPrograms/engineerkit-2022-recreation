import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { db, seed } from "../src/lib/database";
import { publish, seal } from "../src/lib/github";
import { original } from "../src/lib/content";

test("private repository creation, scoped automatic updates, conflicts and no-op sync", async (t) => {
  process.env.EK_DB = ":memory:";
  process.env.GITHUB_TOKEN_KEY = randomBytes(32).toString("hex");
  const conn = db();
  seed(conn);
  conn
    .prepare("INSERT INTO github_accounts VALUES(1,2,'learner',?)")
    .run(seal("test-token"));
  const files: Record<string, string> = {};
  const sha = (v: string) =>
    createHash("sha1")
      .update("blob " + Buffer.byteLength(v) + "\0" + v)
      .digest("hex");
  const messages: string[] = [];
  let created = false;
  const repo = {
    id: 45,
    private: true,
    owner: { id: 2 },
    default_branch: "main",
  };
  t.mock.method(globalThis, "fetch", async (url: string, opts: RequestInit) => {
    assert.equal(
      (opts.headers as Record<string, string>).Authorization,
      "Bearer test-token",
    );
    const body = JSON.parse(String(opts.body || "null"));
    if (url.endsWith("/user/repos")) {
      assert.equal(created, false);
      assert.equal(body.name, "engineerkit-2022-computing");
      assert.equal(body.private, true);
      created = true;
      return Response.json(repo);
    }
    if (url.endsWith("/commits/main"))
      return Response.json({ sha: "abc", commit: { tree: { sha: "root" } } });
    if (url.endsWith("/trees/root"))
      return Response.json({
        tree: Object.entries(files).map(([path, v]) => ({ path, sha: sha(v) })),
      });
    if (url.endsWith("/graphql")) {
      const { input } = body.variables;
      assert.equal(input.expectedHeadOid, "abc");
      messages.push(input.message.headline);
      for (const { path, contents } of input.fileChanges.additions)
        files[path] = Buffer.from(contents, "base64").toString();
      return Response.json({
        data: { createCommitOnBranch: { commit: { oid: "abc" } } },
      });
    }
    return Response.json(repo);
  });
  await publish(1, "computing", true);
  assert.equal(created, false);
  assert.match(
    await publish(1, "computing", false, "First commit"),
    /Published/,
  );
  assert.equal(files.LICENSE, original("LICENSE"));
  assert.ok(files[".gitignore"] && files["README.md"]);
  conn.exec(
    "UPDATE github_repos SET auto=1; INSERT INTO progress VALUES(1,'virtual-machines','completed',1); INSERT INTO answers VALUES(1,'virtual-machines/question/1','My OS answer'),(1,'virtual-machines/work/1','Private notes'),(1,'runtime-mismatch/question/1','Draft')",
  );
  assert.match(await publish(1, "computing", true), /Published/);
  assert.match(files["virtual-machines.md"], /My OS answer/);
  assert.doesNotMatch(JSON.stringify(files), /Private notes|Draft/);
  assert.match(await publish(1, "computing"), /up to date/);
  files["virtual-machines.md"] = "Edited elsewhere";
  assert.match(await publish(1, "computing"), /changed on GitHub/);
  repo.private = false;
  assert.match(await publish(1, "computing"), /privacy/);
  assert.deepEqual(messages, ["First commit", "Update Computing coursework"]);
});
