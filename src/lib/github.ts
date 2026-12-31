import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  createHash,
} from "node:crypto";
import { db, curriculum } from "./database";
import { original } from "./content";
import type { Module } from "./model";

export const configured = () =>
  Boolean(
    process.env.GITHUB_CLIENT_ID &&
    process.env.GITHUB_CLIENT_SECRET &&
    /^[a-f0-9]{64}$/i.test(process.env.GITHUB_TOKEN_KEY || ""),
  );
const key = () => Buffer.from(process.env.GITHUB_TOKEN_KEY!, "hex");
export function seal(token: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const bytes = Buffer.concat([cipher.update(token), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), bytes]).toString("base64");
}
function unseal(value: string) {
  const bytes = Buffer.from(value, "base64");
  const cipher = createDecipheriv("aes-256-gcm", key(), bytes.subarray(0, 12));
  cipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([
    cipher.update(bytes.subarray(28)),
    cipher.final(),
  ]).toString();
}

export const repoName = (id: string) => "engineerkit-2022-" + id;
class SyncError extends Error {}
export async function github<T>(
  token: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const result = await fetch("https://api.github.com" + path, {
    method: body ? "POST" : "GET",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    headers: {
      Authorization: "Bearer " + token,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!result.ok)
    throw new SyncError(
      result.status === 401
        ? "Reconnect GitHub in Accounts."
        : result.status === 422
          ? "GitHub refused creation. Check for an existing repository with this name."
          : "GitHub error " + result.status + ". Check access and retry.",
    );
  return result.json();
}
export function documents(user: number, m: Module) {
  const files: Record<string, string> = {
    LICENSE: original("LICENSE"),
    ".gitignore":
      "# Secrets and local data\n.env*\n!.env.example\n*.pem\n.data/\n*.sqlite*\n\n# Builds and dependencies\nnode_modules/\n.next/\ndist/\ncoverage/\n.venv/\n__pycache__/\n*.log\n.DS_Store\n",
  };
  const readme = [
    "# EngineerKit 2022 · " + m.name,
    "",
    "My coursework for the " +
      m.name +
      " module of the 2022 EngineerKit apprenticeship. Completed lessons link to my answers.",
    "",
  ];
  const completed = db().prepare(
    "SELECT 1 FROM progress WHERE user=? AND lesson=? AND status='completed'",
  );
  const values = db().prepare(
    "SELECT prompt,value FROM answers JOIN prompts ON prompt=prompts.id WHERE user=? AND lesson=?",
  );
  for (const l of m.lessons) {
    const path = l.id + ".md";
    if (!completed.get(user, l.id)) {
      readme.push("- " + l.topic);
      continue;
    }
    readme.push("- [" + l.topic + "](" + path + ")");
    const answers = new Map(
      values.all(user, l.id).map((r) => [r.prompt, String(r.value)]),
    );
    const lines = ["# " + l.topic, "", "## " + l.exercise, ""];
    for (const kind of [
      "outcome",
      "question",
      "embedded",
      "activity",
      "reflection",
    ]) {
      for (const prompt of l.prompts.filter((p) => p.kind === kind)) {
        const answer = answers.get(prompt.id);
        if (!answer?.trim()) continue;
        const label = prompt.html
          .replace(/<[^>]*>/g, "")
          .trim()
          .replace(/&amp;/g, "&")
          .replace(/&quot;/g, '"');
        lines.push("### " + label, "", answer, "");
      }
    }
    files[path] = lines.join("\n");
  }
  files["README.md"] = [
    ...readme,
    "",
    "Questions adapted from [EngineerKit](https://github.com/engineerkit/engineerkit) © 2021–2022 Enok Collective, LLC. See [LICENSE](LICENSE) for the CC BY-NC 4.0 terms. Answers are my own.",
    "",
  ].join("\n");
  return files;
}
type Repo = {
  id: number;
  private: boolean;
  default_branch: string;
  owner: { id: number };
};
type Tree = { truncated: boolean; tree: { path: string; sha: string }[] };
type Commit = { data?: { createCommitOnBranch?: { commit: { oid: string } } } };
const mutation = `mutation Publish($input: CreateCommitOnBranchInput!) {
 createCommitOnBranch(input: $input) { commit { oid } }
}`;
const locks = new Set<string>();
export async function publish(
  user: number,
  id: string,
  automatic = false,
  message = "",
) {
  const conn = db();
  const account = conn
    .prepare("SELECT * FROM github_accounts WHERE user=?")
    .get(user);
  if (!account) return "";
  const args = [user, account.github, id];
  const link = conn
    .prepare(
      "SELECT * FROM github_repos WHERE user=? AND github=? AND module=?",
    )
    .get(...args);
  if (automatic && !link?.auto) return "";
  const lock = user + "/" + id;
  if (locks.has(lock)) return "Sync in progress. Retry from Accounts.";
  locks.add(lock);
  const finish = (status: string) => {
    conn
      .prepare(
        "UPDATE github_repos SET status=? WHERE user=? AND github=? AND module=?",
      )
      .run(status, ...args);
    return status;
  };
  try {
    const mod = curriculum().find((m) => m.id === id);
    if (!mod) throw new SyncError("Unknown module");
    const token = unseal(String(account.token));
    const name = repoName(id);
    const owner = account.login + "/" + name;
    const root = "/repos/" + owner;
    // Only update repositories originally created and bound by this app.
    const repo = link
      ? await github<Repo>(token, root)
      : await github<Repo>(token, "/user/repos", {
          name,
          private: true,
          auto_init: true,
          description: "EngineerKit 2022 · " + mod.name,
        });
    if (
      !repo.private ||
      repo.owner.id !== account.github ||
      (link && link.repo !== repo.id)
    )
      throw new SyncError(
        "Repository identity or privacy changed. Publishing stopped.",
      );
    if (!link)
      conn
        .prepare(
          "INSERT INTO github_repos(user,github,module,repo) VALUES(?,?,?,?)",
        )
        .run(...args, repo.id);
    const branch = repo.default_branch;
    const head = await github<{
      sha: string;
      commit: { tree: { sha: string } };
    }>(token, root + "/commits/" + encodeURIComponent(branch));
    const tree = await github<Tree>(
      token,
      root + "/git/trees/" + head.commit.tree.sha,
    );
    if (tree.truncated)
      throw new SyncError("Cannot verify the full repository tree.");
    const hashes: Record<string, string> = JSON.parse(
      String(link?.hashes || "{}"),
    );
    const additions = [];
    for (const [path, value] of Object.entries(documents(user, mod))) {
      const previous = tree.tree.find((t) => t.path === path)?.sha;
      const sha = createHash("sha1")
        .update("blob " + Buffer.byteLength(value) + "\0" + value)
        .digest("hex");
      if (previous !== sha) {
        if (previous !== hashes[path] && !(path === "README.md" && !link?.head))
          throw new SyncError(
            path + " changed on GitHub. Resolve the difference before syncing.",
          );
        additions.push({
          path,
          contents: Buffer.from(value).toString("base64"),
        });
      }
      hashes[path] = sha;
    }
    let oid = head.sha;
    if (additions.length) {
      const input = {
        branch: { repositoryNameWithOwner: owner, branchName: branch },
        expectedHeadOid: head.sha,
        message: {
          headline:
            message.trim().split(/\r?\n/)[0].slice(0, 120) ||
            "Update " + mod.name + " coursework",
        },
        fileChanges: { additions },
      };
      const result = await github<Commit>(token, "/graphql", {
        query: mutation,
        variables: { input },
      });
      const commit = result.data?.createCommitOnBranch?.commit;
      if (!commit)
        throw new SyncError(
          "Commit rejected. Check branch permissions and retry.",
        );
      oid = commit.oid;
    }
    conn
      .prepare(
        "UPDATE github_repos SET head=?,hashes=? WHERE user=? AND github=? AND module=?",
      )
      .run(oid, JSON.stringify(hashes), ...args);
    return finish(
      additions.length ? "Published " + oid.slice(0, 7) : "Already up to date",
    );
  } catch (e) {
    return finish(
      e instanceof SyncError
        ? e.message
        : "Sync unavailable. Check your GitHub connection and retry.",
    );
  } finally {
    locks.delete(lock);
  }
}
