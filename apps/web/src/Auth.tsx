import { useLocation } from "react-router";
import { useState } from "react";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router";

import { Wordmark } from "./Landing";
import { request } from "./api";

export function Auth({ signup = false }: { signup?: boolean }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { state, hash } = useLocation();
  const invite = signup && hash.startsWith("#invite=") ? hash.slice(8) : "";
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const next = params.get("next") ?? "";
  const destination = /^\/(new|[a-f0-9-]{36})$/.test(next)
    ? next
    : "/dashboard";
  const alternate =
    (signup ? "/login" : "/signup") +
    "?next=" +
    encodeURIComponent(destination);

  async function submit(form: HTMLFormElement) {
    setBusy(true);
    setError("");
    try {
      const data = Object.fromEntries(new FormData(form));
      await request<void>(
        invite ? "/auth/accept" : signup ? "/auth/signup" : "/auth/login",
        invite ? { ...data, token: invite } : data,
      );

      navigate(destination, {
        replace: true,
        state,
      });
    } catch (error) {
      setError(error instanceof Error ? error.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="sf-public sf-auth">
      <title>{signup ? "Create account" : "Sign in"} · Software Factory</title>
      <Link to="/">
        <Wordmark />
      </Link>
      <section>
        <h1>
          {signup ? (
            <>
              Create your <em>account.</em>
            </>
          ) : (
            <>
              Welcome <em>back.</em>
            </>
          )}
        </h1>
        <p>
          {signup
            ? invite
              ? "Accept your employee invitation with the invited email."
              : "Create a client account to start your project."
            : "Sign in to your Software Factory workspace."}
        </p>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void submit(event.currentTarget);
          }}
        >
          {signup && (
            <label>
              Full name
              <input
                autoComplete="name"
                name="name"
                required
                maxLength={80}
                pattern=".*\S.*"
              />
            </label>
          )}
          <label>
            Email address
            <input
              type="email"
              autoComplete="email"
              name="email"
              required
              maxLength={254}
            />
          </label>
          <label htmlFor="password">Password</label>
          <div className="sf-password">
            <input
              id="password"
              type={visible ? "text" : "password"}
              name="password"
              required
              autoComplete={signup ? "new-password" : "current-password"}
              minLength={signup ? 6 : 1}
              maxLength={256}
            />
            <button
              type="button"
              aria-label={visible ? "Hide password" : "Show password"}
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {signup && <small>Use at least 6 characters.</small>}
          {error && <p role="alert">{error}</p>}
          <button className="sf-action" disabled={busy}>
            {busy ? "Please wait…" : signup ? "Create account" : "Sign in"}{" "}
            <ArrowRight size={18} />
          </button>
        </form>
        <p>
          {signup ? "Already have an account?" : "New to Software Factory?"}{" "}
          <Link to={alternate} state={state}>
            {signup ? "Sign in" : "Create account"}
          </Link>
        </p>
      </section>
    </main>
  );
}
