import { useLocation } from "react-router";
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
import {
  ArrowRight,
  Folder,
  Plus,
  RefreshCw,
  AudioLines,
  Users,
  Sparkles,
  LayoutGrid,
  FileText,
  MessagesSquare,
  Activity,
  LogOut,
  Menu,
  X,
  ChevronRight,
  Layers,
  Search,
} from "lucide-react";
import type { Project, Session } from "@sf/contracts";
import { Card, CardContent } from "@/components/ui/card";
import { DraftHistory, status } from "./DraftHistory";
import { Drafting } from "./Drafting";
import { request, type Save } from "./api";
import "./styles.css";
import { Auth } from "./Auth";
import { Collaboration } from "./Collaboration";
import { Directory, Assignments } from "./Team";
import { Landing, Wordmark } from "./Landing";

function Blueprint() {
  return (
    <svg
      className="blueprint"
      aria-hidden="true"
      viewBox="0 0 244 132"
      fill="none"
    >
      <g stroke="#ed6729" strokeWidth=".8" opacity=".55" strokeDasharray="3 4">
        <path d="M0 38l192 96M46 0l198 99M0 98L196 0M53 135l191-96M64 0v124M188 0v124M126 0v132" />
      </g>
      {[0, 1, 2].map((i) => (
        <g
          key={i}
          transform={"translate(0 " + (50 - i * 23) + ")"}
          stroke="#ed570c"
          strokeLinejoin="round"
        >
          <path
            d="M64 38l62 31 62-31v7l-62 31-62-31z"
            fill={i === 2 ? "#ec4c00" : "#ffceb4"}
          />
          <path
            d="M64 38l62-31 62 31-62 31z"
            fill={i === 2 ? "#ff722f" : "#fff8f0"}
          />
          <path d="M126 69v7" />
        </g>
      ))}
      <path d="M96 42l22-11 12 6 15-8 11 6-27 14-12-6-10 5z" fill="white" />
    </svg>
  );
}

function NewProject({ save }: { save: Save }) {
  const { state } = useLocation();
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
      <div className="welcome">
        <h1>New project</h1>
        <p>
          Tell us what you want to build. You can refine the details together
          with AI or an engineer.
        </p>
        <Blueprint />
      </div>
      <div className="form-body">
        <label>
          Project title <span className="optional">Optional</span>
          <input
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
            defaultValue={state?.brief}
            maxLength={10000}
            rows={5}
            placeholder="What are you building, who is it for, and what should it do?"
          />
        </label>
        <fieldset className="delivery">
          <legend>Delivery preference</legend>
          <div>
            {(
              [
                [
                  "AI_ONLY",
                  "AI only",
                  "Work directly with the AI assistant.",
                  Sparkles,
                ],
                [
                  "WITH_ENGINEERS",
                  "AI with human engineers",
                  "Get guidance from the team as well.",
                  Users,
                ],
              ] as const
            ).map(([value, name, description, Icon]) => (
              <label key={value}>
                <input
                  type="radio"
                  name="delivery"
                  defaultChecked={value === "AI_ONLY"}
                  value={value}
                />
                <Icon size={21} />
                <strong>{name}</strong>
                <small>{description}</small>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="row spread submit-project">
          <small>You can request human help at any time.</small>
          <button>
            Create project <ArrowRight size={17} />
          </button>
        </div>
      </div>
    </form>
  );
}

function projectStatus(project: Project) {
  const latest = project.runs?.[0];
  if (latest && latest.status !== "COMPLETED")
    return {
      QUEUED: "Queued",
      RUNNING: "Drafting",
      PAUSED: "Paused",
      FAILED: "Draft failed",
      CANCELLED: "Cancelled",
    }[latest.status];
  return status(project.drafts[0]);
}
type DetailProps = {
  project: Project;
  session: Session;
  save: Save;
  refresh: () => Promise<void>;
};

function ProjectDetail({ project, session, save, refresh }: DetailProps) {
  const role = session.user.role;
  return (
    <>
      <div className="row spread project-heading" id="overview">
        <h1>{project.title}</h1>
        <span className="count">{projectStatus(project)}</span>
      </div>
      <div className="overview-grid">
        <Card>
          <CardContent>
            <h2>
              <Layers />
              Project overview
            </h2>
            <p className="brief">{project.brief}</p>
            <div className="metadata">
              <small>Client · {project.owner.name}</small>
              <small>Delivery · {deliveryLabel(project)}</small>
              <Assignments project={project} session={session} save={save} />
            </div>
          </CardContent>
        </Card>
        <Card id="collaboration">
          <CardContent>
            <Collaboration
              project={project}
              session={session}
              refresh={refresh}
            />
          </CardContent>
        </Card>
      </div>
      <Card id="activity">
        <CardContent>
          <Drafting
            project={project}
            adapter={session.adapter}
            role={role}
            save={save}
          />
        </CardContent>
      </Card>
      <Card id="requirements">
        <CardContent>
          {!project.drafts.length && (
            <h2>
              <FileText />
              Requirements
            </h2>
          )}
          {project.notes
            .filter((note) => note.kind === "REQUIREMENTS")
            .map((note) => (
              <article key={note.id} className="confirmed">
                <strong>Confirmed requirements</strong>
                <small>Confirmed by {note.author}</small>
                <p>{note.text}</p>
              </article>
            ))}
          <DraftHistory
            key={project.drafts[0]?.id}
            project={project}
            client={role === "CLIENT"}
            save={save}
          />
        </CardContent>
      </Card>
    </>
  );
}

function deliveryLabel(project: Project) {
  return project.delivery === "AI_ONLY"
    ? "AI only"
    : project.delivery
      ? "AI with human engineers"
      : "Unspecified";
}

function AdminProjects({
  projects,
  active,
}: {
  projects: Project[];
  active?: string;
}) {
  const [query, search] = useState("");
  const [filter, select] = useState("");
  const rows = projects.filter((p) => {
    const matches = [
      p.title,
      p.owner.name,
      p.brief,
      ...p.employees.map((e) => e.name),
    ].some((value) => value.toLowerCase().includes(query.trim().toLowerCase()));
    if (!matches) return false;
    if (filter === "help")
      return p.notes.some((n) => n.kind === "HELP" && !n.resolution);
    if (filter === "unassigned") return !p.employees.length;
    return !filter || filter === projectStatus(p);
  });
  return (
    <section className="project-index" id="index">
      <h2>
        All projects <span className="count">{projects.length}</span>
      </h2>
      <div className="row">
        <Search size={18} />
        <input
          type="search"
          aria-label="Search projects"
          placeholder="Search projects, clients or employees"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="Filter projects"
          value={filter}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">All projects</option>
          <option value="help">Open help requests</option>
          <option value="unassigned">Unassigned</option>
          {[...new Set(projects.map(projectStatus))].map((status) => (
            <option key={status}>{status}</option>
          ))}
        </select>
      </div>
      <table>
        <thead>
          <tr>
            <th>Project</th>
            <th>Client</th>
            <th>Delivery</th>
            <th>Team</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id}>
              <td>
                <Link
                  aria-current={p.id === active ? "page" : undefined}
                  to={"/" + p.id + "#overview"}
                >
                  {p.title}
                </Link>
              </td>
              <td>{p.owner.name}</td>
              <td>{deliveryLabel(p)}</td>
              <td>
                {p.employees.map((e) => e.name).join(", ") || "Unassigned"}
              </td>
              <td>
                {projectStatus(p)}
                {p.notes.some((n) => n.kind === "HELP" && !n.resolution) &&
                  " · Help requested"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p>No matching projects</p>}
    </section>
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
    <nav aria-label="Project list">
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
            to={"/" + project.id + "#overview"}
            aria-current={active === project.id ? "page" : undefined}
          >
            <strong>
              <Folder size={17} /> {project.title}
            </strong>
            <small>
              {latest && "V" + latest.version + " · "}
              {projectStatus(project)}
              {project.notes.some((n) => n.kind === "HELP" && !n.resolution) &&
                " · Help requested"}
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
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 901px)");
    const close = () => setMenu(false);
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, []);
  const { pathname, hash, key } = useLocation();
  const { id, workspace } = useParams();
  const navigate = useNavigate();
  const { state } = useLocation();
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

  const currentProject = id ? projects.find((p) => p.id === id) : projects[0];
  useEffect(() => {
    setMenu(false);
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash, key, currentProject?.id]);
  const liveRun = currentProject?.runs?.find(
    (r) => r.status === "RUNNING" || r.status === "QUEUED",
  );
  const stream = liveRun
    ? "/api/projects/" + currentProject?.id + "/runs/" + liveRun.id + "/events"
    : null;
  useEffect(() => {
    if (!session || busy) return;
    let stopped = false;
    let loading = false;
    async function sync(directory = false) {
      if (loading) return;
      loading = true;
      try {
        const rows = await request<Project[]>("/projects");
        if (!stopped) setProjects(rows);
        if (directory && session?.user.role === "ADMIN") {
          const fresh = await request<Session | null>("/session");
          if (!stopped && fresh) setSession(fresh);
        }
      } catch {
        if (!stopped) setError("Refresh to reconnect.");
      } finally {
        loading = false;
      }
    }
    const events = stream ? new EventSource(stream) : null;
    if (events) events.onmessage = () => void sync();
    const timer = setInterval(() => void sync(true), 7000);
    return () => {
      stopped = true;
      events?.close();
      clearInterval(timer);
    };
  }, [session?.user.id, busy, stream]);

  const save: Save = (path, body, method) =>
    perform(async () => {
      const result = await request<{ id: string }>(path, body, method);
      await load();
      if (path === "/projects") navigate("/" + result.id);
    });

  if (!session && busy) return <p role="status">Loading workspace…</p>;

  if (!session && error) return <p role="alert">{error}</p>;

  if (!session) {
    const next = id ? "/" + id : "/dashboard";
    const entry = id === "new" ? "/signup" : "/login";
    return (
      <Navigate
        replace
        state={state}
        to={entry + "?next=" + encodeURIComponent(next)}
      />
    );
  }

  const home = session.user.role.toLowerCase();
  if ((!id && workspace !== home) || (id === "new" && home !== "client")) {
    return <Navigate replace to={"/dashboard/" + home} />;
  }

  const active = currentProject;
  const client = session?.user.role === "CLIENT";
  const creating = client && (id === "new" || (!id && !projects.length));

  const admin = home === "admin";
  const title = client
    ? "My projects"
    : admin
      ? "All projects"
      : "Assigned projects";
  return (
    <div
      className="dashboard"
      onKeyDown={(event) => {
        if (event.key === "Escape") setMenu(false);
      }}
    >
      <aside
        className={menu ? "sidebar shown" : "sidebar"}
        id="workspace-menu"
        onClick={(e) => {
          if ((e.target as Element).closest("a")) setMenu(false);
        }}
      >
        <Link to="/" className="brand">
          <Wordmark />
        </Link>
        <button
          className="icon menu close-menu"
          aria-label="Close menu"
          onClick={() => setMenu(false)}
        >
          <X />
        </button>
        <div className="side-scroll">
          {client && (
            <Link
              className="button"
              aria-current={creating ? "page" : undefined}
              to="/new"
            >
              <Plus size={18} />
              New project
            </Link>
          )}
          <div className="shortcuts">
            <Link
              to={"/dashboard/" + home}
              aria-current={!id && !creating ? "page" : undefined}
            >
              <LayoutGrid />
              {title}
            </Link>
            {admin && (
              <a
                href="#people"
                onClick={() => {
                  const el = document.querySelector("details.directory");
                  el?.setAttribute("open", "");
                }}
              >
                <Users />
                People
              </a>
            )}
            {!creating && active && (
              <>
                <a href="#overview">
                  <Layers />
                  Overview
                </a>
                <a href="#collaboration">
                  <MessagesSquare />
                  Collaboration
                </a>
                <a href="#activity">
                  <Activity />
                  Agent activity
                </a>
                <a href="#requirements">
                  <FileText />
                  Requirements
                </a>
              </>
            )}
          </div>
          <ProjectList projects={projects} active={active?.id} />
        </div>
        <div className="profile">
          <span className="avatar">
            {session.user.name.slice(0, 1).toUpperCase()}
          </span>
          <div>
            <strong>{session.user.name}</strong>
            <small>{home}</small>
          </div>
          <button
            className="icon"
            aria-label="Sign out"
            title="Sign out"
            disabled={busy}
            onClick={() => void perform(logout)}
          >
            <LogOut />
          </button>
        </div>
      </aside>
      {menu && (
        <button
          aria-label="Close navigation"
          className="backdrop"
          onClick={() => setMenu(false)}
        />
      )}
      <div className="workspace" inert={menu}>
        <header className="row">
          <button
            className="icon menu"
            aria-controls="workspace-menu"
            aria-expanded={menu}
            aria-label="Toggle navigation"
            onClick={() => setMenu(!menu)}
          >
            <Menu />
          </button>
          <span>{home} workspace</span>
          <ChevronRight size={15} />
          <strong>{creating ? "New project" : title}</strong>
          <button
            className="icon"
            title="Refresh workspace"
            disabled={busy}
            aria-label="Refresh"
            onClick={() => perform(load)}
          >
            <RefreshCw />
          </button>
          {client && !creating && (
            <Link
              className="button mobile-new"
              to="/new"
              aria-label="New project"
            >
              <Plus size={17} />
            </Link>
          )}
        </header>
        <main className={creating ? "intake" : ""}>
          {error && <p role="alert">{error}</p>}
          {admin && (
            <>
              <Directory session={session} save={save} />
              <AdminProjects projects={projects} active={active?.id} />
            </>
          )}
          <fieldset disabled={busy}>
            {creating ? (
              <Card>
                <NewProject save={save} />
              </Card>
            ) : active ? (
              <ProjectDetail
                key={active.id}
                project={active}
                session={session}
                refresh={load}
                save={save}
              />
            ) : (
              <Card className="empty">
                <Folder />
                <h2>{id ? "Project unavailable" : "No projects yet"}</h2>
                <p>
                  {id
                    ? "Select another project from your workspace."
                    : admin
                      ? "New client projects will appear here."
                      : "Projects will appear here when an admin assigns you."}
                </p>
              </Card>
            )}
          </fieldset>
          {!creating && (
            <footer>
              <AudioLines size={15} />
              {session.adapter === "fixture"
                ? "Fixture mode · Test drafts"
                : session.adapter === "off"
                  ? "Drafting is not configured"
                  : "OpenAI drafting"}
            </footer>
          )}
          {creating && session.adapter === "fixture" && (
            <footer>Fixture mode · Test drafts</footer>
          )}
        </main>
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Auth key="login" />} />
      <Route path="/signup" element={<Auth key="signup" signup />} />
      <Route path="/dashboard/:workspace?" element={<Dashboard />} />
      <Route path="/:id" element={<Dashboard />} />
    </Routes>
  </BrowserRouter>,
);
