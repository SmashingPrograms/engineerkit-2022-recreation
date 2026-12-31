"use server";
import { randomBytes, createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { current, digest } from "@/lib/session";
import { db, transaction } from "@/lib/database";
import { configured, publish } from "@/lib/github";

export async function connect() {
  const user = await current();
  if (!user || !configured()) redirect("/accounts");
  const jar = await cookies();
  const host = (await headers()).get("host");
  if (!["localhost:3001", "127.0.0.1:3001"].includes(host || ""))
    redirect("/accounts?notice=Use+localhost+port+3001");
  const verifier = randomBytes(32).toString("base64url");
  const state = digest(verifier + jar.get("ek-session")!.value);
  const callback = "http://" + host + "/api/github/callback";
  jar.set("ek-pkce", verifier, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 600,
    path: "/api/github/callback",
  });
  const query = new URLSearchParams({
    client_id: process.env.GITHUB_CLIENT_ID!,
    redirect_uri: callback,
    scope: "repo",
    state,
    code_challenge_method: "S256",
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
  });
  redirect("https://github.com/login/oauth/authorize?" + query);
}

export async function manage(data: FormData) {
  const user = await current();
  if (!user) redirect("/login?next=/accounts");
  const conn = db();
  const account = conn
    .prepare("SELECT github FROM github_accounts WHERE user=?")
    .get(user.id);
  if (!account || String(account.github) !== data.get("account"))
    redirect("/accounts");
  const op = data.get("op");
  const moduleId = String(data.get("module"));
  let status = "";
  if (op === "disconnect") {
    transaction(conn, () => {
      conn.prepare("UPDATE github_repos SET auto=0 WHERE user=?").run(user.id);
      conn.prepare("DELETE FROM github_accounts WHERE user=?").run(user.id);
    });
    status = "Disconnected locally. You can revoke access in GitHub settings.";
  } else if (op === "toggle") {
    conn
      .prepare(
        "UPDATE github_repos SET auto=1-auto WHERE user=? AND github=? AND module=?",
      )
      .run(user.id, account.github, moduleId);
  } else if (op === "sync") {
    status = await publish(
      user.id,
      moduleId,
      false,
      String(data.get("message") || ""),
    );
  }
  redirect(
    "/accounts?notice=" +
      encodeURIComponent(status) +
      "#" +
      encodeURIComponent(moduleId),
  );
}
