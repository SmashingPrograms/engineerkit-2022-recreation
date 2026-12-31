import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { current, digest } from "@/lib/session";
import { configured, github, seal } from "@/lib/github";
import { db } from "@/lib/database";

export async function GET(req: Request) {
  const jar = await cookies();
  const user = await current();
  const verifier = jar.get("ek-pkce")?.value;
  jar.set("ek-pkce", "", { path: "/api/github/callback", maxAge: 0 });
  const query = new URL(req.url).searchParams;
  const code = query.get("code");
  if (
    !user ||
    !configured() ||
    !code ||
    !verifier ||
    query.get("state") !== digest(verifier + jar.get("ek-session")!.value)
  )
    redirect("/accounts?notice=Authorization+cancelled+or+expired");
  try {
    const res = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json" },
      body: new URLSearchParams({
        client_id: process.env.GITHUB_CLIENT_ID!,
        client_secret: process.env.GITHUB_CLIENT_SECRET!,
        code,
        code_verifier: verifier,
        redirect_uri:
          "http://" + req.headers.get("host") + "/api/github/callback",
      }),
      signal: AbortSignal.timeout(15000),
    });
    const token = (await res.json()).access_token;
    if (!token) throw Error();
    const profile = await github<{ id: number; login: string }>(token, "/user");
    db()
      .prepare(
        "INSERT INTO github_accounts VALUES(?,?,?,?) ON CONFLICT(user) DO UPDATE SET github=excluded.github, login=excluded.login,token=excluded.token",
      )
      .run(user.id, profile.id, profile.login, seal(token));
  } catch {
    redirect(
      "/accounts?notice=GitHub+connection+failed.+Check+OAuth+settings+and+retry.",
    );
  }
  redirect("/accounts?notice=GitHub+connected");
}
