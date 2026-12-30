import { useState } from "react";
import { MessagesSquare, Video } from "lucide-react";
import type { Project, Session } from "@sf/contracts";
import { request } from "./api";
import { Voice } from "./Voice";

export function Collaboration({
  project,
  session,
  refresh,
}: {
  project: Project;
  session: Session;
  refresh: () => Promise<void>;
}) {
  const path = "/projects/" + project.id;
  const client = session.user.role === "CLIENT";
  const [call, setCall] = useState<{ url: string; callUntil: string }>();
  const active =
    project.callUntil && Date.parse(project.callUntil) > Date.now();
  const url =
    active && call?.callUntil === project.callUntil ? call?.url : undefined;
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please retry");
    } finally {
      setBusy(false);
    }
  }
  const notes = project.notes.filter((n) => n.kind !== "REQUIREMENTS");
  const [expanded, setExpanded] = useState(() => notes.length > 0);
  const pending = project.notes.filter(
    (n) => n.kind === "HELP" && !n.resolution,
  );
  return (
    <section>
      <h2>
        <MessagesSquare />
        Collaboration
      </h2>
      <fieldset disabled={busy}>
        <div className="row">
          {client &&
            (session.voice ? (
              <Voice path={path} brief={project.brief} refresh={refresh} />
            ) : (
              <small>Voice discovery isn’t configured.</small>
            ))}
          {session.user.role !== "ADMIN" &&
            (!project.employees.length ? (
              <small>Video opens when an employee is assigned.</small>
            ) : !session.video ? (
              <small>Video calls aren’t configured.</small>
            ) : (
              <>
                {active && (
                  <small>
                    Meeting open until{" "}
                    {new Date(project.callUntil!).toLocaleTimeString()}
                  </small>
                )}
                {client || active ? (
                  <button
                    className="secondary"
                    onClick={() =>
                      url
                        ? setCall(undefined)
                        : submit(async () => {
                            setCall(
                              await request(path + "/video", {
                                action: active ? "join" : "start",
                              }),
                            );
                            await refresh();
                          })
                    }
                  >
                    <Video size={16} />
                    {url
                      ? "Leave call"
                      : active
                        ? "Join call"
                        : "Start video call"}
                  </button>
                ) : (
                  <small>Waiting for the client to start a meeting.</small>
                )}
                {client && active && (
                  <button
                    className="secondary"
                    onClick={() =>
                      submit(async () => {
                        await request(path + "/video", { action: "close" });
                        setCall(undefined);
                        await refresh();
                      })
                    }
                  >
                    Close meeting
                  </button>
                )}
              </>
            ))}
        </div>
        {url && (
          <iframe
            title="Private project call"
            src={url}
            allow="camera; microphone; fullscreen; display-capture; autoplay"
            referrerPolicy="no-referrer"
            className="call"
          />
        )}
        {error && <p role="alert">{error}</p>}
        <details
          open={expanded}
          onToggle={(e) => setExpanded(e.currentTarget.open)}
        >
          <summary>
            Project notes ·{" "}
            {pending.length
              ? pending.length +
                (pending.length === 1
                  ? " open help request"
                  : " open help requests")
              : client
                ? "Request human assistance"
                : "Add a note"}
          </summary>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const data = Object.fromEntries(new FormData(form));
              void submit(async () => {
                await request(path + "/notes", data);
                form.reset();
                await refresh();
              });
            }}
          >
            {client ? (
              <input type="hidden" name="kind" value="HELP" />
            ) : (
              <label>
                Note type{" "}
                <select name="kind">
                  <option value="INSTRUCTION">
                    Instruction for the next draft
                  </option>
                  <option value="HELP">Request human assistance</option>
                </select>
              </label>
            )}
            <label>
              {client ? "Request human assistance" : "Project note"}
              <textarea required name="text" maxLength={4000} rows={2} />
            </label>
            <button>{client ? "Request help" : "Add note"}</button>
          </form>
          {notes.map((note) => (
            <article className="note" key={note.id}>
              <small>
                {
                  {
                    HELP: "Help request",
                    INSTRUCTION: "Agent instruction",
                    REQUIREMENTS: "Confirmed requirements",
                  }[note.kind]
                }{" "}
                · {note.author}
              </small>
              <p>{note.text}</p>
              {note.resolution ? (
                <p>
                  Resolved by {note.resolvedBy} · {note.resolution}
                </p>
              ) : (
                note.kind === "HELP" &&
                !client && (
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      const data = Object.fromEntries(
                        new FormData(event.currentTarget),
                      );
                      void submit(async () => {
                        await request(path + "/notes/" + note.id, data, "PUT");
                        await refresh();
                      });
                    }}
                  >
                    <input
                      name="resolution"
                      placeholder="Resolution"
                      aria-label="Resolution"
                      maxLength={4000}
                      required
                    />
                    <button>Resolve</button>
                  </form>
                )
              )}
            </article>
          ))}
        </details>
      </fieldset>
    </section>
  );
}
