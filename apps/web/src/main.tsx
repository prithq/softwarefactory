import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Navigate,
  Link,
  useNavigate,
  useParams,
  Routes,
  Route,
} from "react-router";
import { ArrowRight, Folder, Layers, Plus, RefreshCw } from "lucide-react";
import type { Project, Session } from "@sf/contracts";
import { Card, CardContent } from "@/components/ui/card";
import { DraftHistory, status } from "./DraftHistory";
import { Drafting } from "./Drafting";
import { request, type Save } from "./api";
import "./styles.css";
import { Auth } from "./Auth";
import { Landing } from "./Landing";

function NewProject({ save }: { save: Save }) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void save(
          "/projects",
          Object.fromEntries(new FormData(event.currentTarget)),
        );
      }}
    >
      <h2>New project</h2>
      <p className="muted">
        Start with a brief. You can review the requirements here once a draft is
        ready.
      </p>
      <label>
        Project title
        <input
          required
          name="title"
          maxLength={120}
          placeholder="e.g. Studio booking portal"
        />
      </label>
      <label>
        Project brief
        <textarea
          required
          name="brief"
          maxLength={10000}
          rows={6}
          placeholder="What are you building, who is it for, and what should it do?"
        />
      </label>
      <button>
        Create project <ArrowRight size={16} />
      </button>
    </form>
  );
}

type DetailProps = { project: Project; session: Session; save: Save };

function ProjectDetail({ project, session, save }: DetailProps) {
  const role = session.user.role;
  return (
    <>
      <div className="row spread">
        <h2>{project.title}</h2>
        {role === "ADMIN" && (
          <select
            aria-label="Assigned employee"
            value={project.employee?.id ?? ""}
            onChange={(event) =>
              save(
                "/projects/" + project.id + "/employee",
                { employeeId: event.target.value || null },
                "PUT",
              )
            }
          >
            <option value="">Unassigned</option>
            {session.employees.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name}
              </option>
            ))}
          </select>
        )}
      </div>
      <small>Client · {project.owner.name}</small>
      <h3>Project brief</h3>
      <p>{project.brief}</p>
      {role !== "CLIENT" && (
        <Drafting project={project} adapter={session.adapter} save={save} />
      )}
      <hr />
      <DraftHistory
        key={project.drafts[0]?.id}
        project={project}
        client={role === "CLIENT"}
        save={save}
      />
    </>
  );
}

function ProjectList({
  projects,
  active,
}: {
  projects: Project[];
  active?: string;
}) {
  return (
    <nav>
      <div className="row spread">
        <h3>Projects</h3>
        <span className="count">{projects.length}</span>
      </div>
      {!projects.length && <p className="muted">No projects yet</p>}
      {projects.map((project) => {
        const pending = project.drafts.filter((draft) => !draft.review);
        const latest = project.drafts[0];
        return (
          <Link
            key={project.id}
            to={"/" + project.id}
            aria-current={active === project.id ? "page" : undefined}
          >
            <strong>
              <Folder size={17} /> {project.title}
            </strong>
            <small>
              {latest && "V" + latest.version + " · "}
              {status(latest)}
            </small>
            {pending.length > 0 && (
              <small className="pending">
                Review {pending.map((draft) => "V" + draft.version).join(", ")}
              </small>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function Dashboard() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState<Session>();
  const [projects, setProjects] = useState<Project[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);

  async function perform(action: () => Promise<void>) {
    setError("");
    setBusy(true);
    try {
      await action();
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Unable to load workspace",
      );
    } finally {
      setBusy(false);
    }
  }

  async function load() {
    const current = await request<Session | null>("/session");
    setSession(current ?? undefined);
    setProjects(current ? await request<Project[]>("/projects") : []);
  }

  async function logout() {
    await request("/auth/logout", {});
    navigate("/", { replace: true });
  }

  useEffect(() => {
    void perform(() => load());
  }, []);

  const running = projects.some((project) =>
    project.runs?.some((run) => run.status === "RUNNING"),
  );
  useEffect(() => {
    if (!running || busy) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const updated = await request<Project[]>("/projects");
        if (!controller.signal.aborted) setProjects(updated);
      } catch {
        setError("Refresh to reconnect.");
      }
    }, 750);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [projects, busy, running]);

  const save: Save = (path, body, method) =>
    perform(async () => {
      const result = await request<{ id: string }>(path, body, method);
      setProjects(await request<Project[]>("/projects"));
      if (path === "/projects") navigate("/" + result.id);
    });

  if (!session && busy) return <p role="status">Loading workspace…</p>;

  if (!session && error) return <p role="alert">{error}</p>;

  if (!session) {
    const next = id ? "/" + id : "/dashboard";
    const entry = id === "new" ? "/signup" : "/login";
    return (
      <Navigate replace to={entry + "?next=" + encodeURIComponent(next)} />
    );
  }

  if (id === "new" && session.user.role !== "CLIENT") {
    return <Navigate replace to="/dashboard" />;
  }

  const active = id
    ? projects.find((project) => project.id === id)
    : projects[0];
  const client = session?.user.role === "CLIENT";
  const creating = client && (id === "new" || (!id && !projects.length));

  return (
    <>
      <header>
        <div className="wrap row spread">
          <Link to="/" className="brand">
            <Layers size={29} /> Software Factory
          </Link>

          <div className="row">
            <span>{session.user.name}</span>
            <button
              className="secondary"
              disabled={busy}
              onClick={() => void perform(logout)}
            >
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {error && <p role="alert">{error}</p>}
        <div className="row spread heading">
          <div>
            <small className="eyebrow">{session.user.role} WORKSPACE</small>
            <h1>
              {client
                ? "My projects"
                : session.user.role === "ADMIN"
                  ? "All projects"
                  : "Assigned projects"}
            </h1>
          </div>
          <div className="row">
            <button
              className="secondary"
              disabled={busy}
              aria-label="Refresh"
              onClick={() => perform(() => load())}
            >
              <RefreshCw size={17} />
            </button>
            {client && !creating && (
              <Link className="button" to="/new">
                <Plus size={17} /> New project
              </Link>
            )}
          </div>
        </div>
        <div className="layout">
          <ProjectList projects={projects} active={active?.id} />
          <Card>
            <CardContent>
              <fieldset disabled={busy}>
                {creating ? (
                  <NewProject save={save} />
                ) : active ? (
                  <ProjectDetail
                    key={active.id}
                    project={active}
                    session={session}
                    save={save}
                  />
                ) : (
                  <p>
                    {id ? "Project unavailable" : "No projects available yet."}
                  </p>
                )}
              </fieldset>
            </CardContent>
          </Card>
        </div>
        <footer>
          Software Factory ·{" "}
          {session.adapter === "fixture"
            ? "Fixture mode · No model requests leave this app"
            : "OpenAI mode"}
        </footer>
      </main>
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Auth key="login" />} />
      <Route path="/signup" element={<Auth key="signup" signup />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/:id" element={<Dashboard />} />
    </Routes>
  </BrowserRouter>,
);
