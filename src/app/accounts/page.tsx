import { redirect } from "next/navigation";
import { current, summaries } from "@/lib/session";
import { db } from "@/lib/database";
import { configured, repoName } from "@/lib/github";
import { connect, manage } from "./actions";

export default async function Accounts({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const user = await current();
  if (!user) redirect("/login?next=/accounts");
  const account = db()
    .prepare("SELECT login,github FROM github_accounts WHERE user=?")
    .get(user.id);
  const notice = (await searchParams).notice;
  return (
    <div className="reading accounts">
      <h1>Accounts</h1>
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      <section className="panel">
        <h2>GitHub</h2>
        {account ? (
          <form action={manage} className="row">
            <strong>@{String(account.login)}</strong>
            <input
              type="hidden"
              name="account"
              value={String(account.github)}
            />
            <button className="outline" name="op" value="disconnect">
              Disconnect
            </button>
          </form>
        ) : (
          <>
            <p>
              Link your GitHub account to publish completed coursework to
              private repositories. GitHub’s OAuth repo permission grants broad
              access to public and private repositories. EngineerKit only
              updates repositories it creates.
            </p>
            {configured() ? (
              <form action={connect}>
                <button className="primary">Connect GitHub</button>
              </form>
            ) : (
              <div className="prose">
                <h3>Set up GitHub OAuth</h3>
                <p>
                  Register a{" "}
                  <a
                    href="https://github.com/settings/applications/new"
                    target="_blank"
                    rel="noreferrer"
                  >
                    GitHub OAuth app
                  </a>{" "}
                  with homepage <code>http://localhost:3001</code> and callback{" "}
                  <code>http://localhost:3001/api/github/callback</code>.
                </p>
                <p>
                  Enter your client ID and secret in <code>.env.local</code>. If
                  this file is missing, copy <code>.env.example</code> and
                  generate the token encryption key with{" "}
                  <code>openssl rand -hex 32</code>. Restart EngineerKit and
                  return here using localhost.
                </p>
              </div>
            )}
          </>
        )}
        <a
          className="text"
          href="https://github.com/settings/applications"
          target="_blank"
          rel="noreferrer"
        >
          Manage GitHub access ↗
        </a>
      </section>
      <h2>Module repositories</h2>
      <p>
        Creating a repository publishes a README, .gitignore, the original
        LICENSE and Markdown for completed lessons. This includes learning
        outcomes, questions, additional exercises and personal reflections.
        Code, submission notes and uploads stay local. Review answers for
        sensitive details first.
      </p>
      <p>
        Enable automatic commits per module to sync on lesson completion. Use
        Sync now for later edits. Reopening a lesson keeps its published copy on
        GitHub.
      </p>
      {account &&
        summaries().map((m) => {
          const repo = db()
            .prepare(
              "SELECT * FROM github_repos WHERE user=? AND github=? AND module=?",
            )
            .get(user.id, account.github, m.id);
          const name = repoName(m.id);
          return (
            <form className="panel" key={m.id} id={m.id} action={manage}>
              <input
                type="hidden"
                name="account"
                value={String(account.github)}
              />
              <input type="hidden" name="module" value={m.id} />
              <h3>{m.name}</h3>
              {repo ? (
                <>
                  <a
                    className="text"
                    href={"https://github.com/" + account.login + "/" + name}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {name} ↗
                  </a>
                  <p role="status">{String(repo.status || "Setup pending")}</p>
                </>
              ) : (
                <p>{name}</p>
              )}
              <input
                aria-label={"Commit message for " + m.name}
                name="message"
                maxLength={120}
                placeholder={"Update " + m.name + " coursework"}
              />
              <div className="actions">
                <button className="primary" name="op" value="sync">
                  {repo ? "Sync now" : "Create private repository"}
                </button>
                {repo && (
                  <button className="outline" name="op" value="toggle">
                    {repo.auto
                      ? "Disable automatic commits"
                      : "Enable automatic commits"}
                  </button>
                )}
              </div>
            </form>
          );
        })}
    </div>
  );
}
