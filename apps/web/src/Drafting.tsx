import { Activity } from "lucide-react";
import { useState } from "react";
import { Play } from "lucide-react";
import type { Project, Run } from "@sf/contracts";
import type { Save } from "./api";

function Timeline({ run }: { run: Run }) {
  return (
    <details open className={run.status === "FAILED" ? "failed" : ""}>
      <summary>
        {run.status} · {run.adapter} ·{" "}
        {new Date(run.createdAt).toLocaleString()}
      </summary>
      <ol>
        {run.events.map((event, index) => (
          <li key={index}>
            <small>{new Date(event.createdAt).toLocaleTimeString()}</small>{" "}
            {event.detail}
          </li>
        ))}
      </ol>
      {run.transcript && (
        <details>
          <summary>Saved inputs</summary>
          <p>{run.brief}</p>
          <p>{run.transcript}</p>
        </details>
      )}
    </details>
  );
}

export function Drafting({
  project,
  adapter,
  role,
  save,
}: {
  project: Project;
  adapter: string;
  role: string;
  save: Save;
}) {
  const runs = project.runs ?? [];
  const [transcript, setTranscript] = useState(runs[0]?.transcript ?? "");
  const [invalid, setInvalid] = useState(false);
  const running = runs.some((run) =>
    ["QUEUED", "RUNNING", "PAUSED"].includes(run.status),
  );

  async function start() {
    const source =
      transcript.trim() || "Use the client-confirmed requirements.";
    await save("/projects/" + project.id + "/runs", {
      transcript: source,
      invalid,
    });
    setInvalid(false);
  }

  return (
    <section className="drafting">
      <h2>
        <Activity />
        Agent activity
      </h2>
      {!runs.length && (
        <p className="muted">
          No runs yet. Drafting progress will appear here.
        </p>
      )}
      {role !== "CLIENT" &&
        (adapter === "off" ? (
          <small>Requirements drafting isn’t connected.</small>
        ) : (
          <>
            <label>
              Discovery transcript
              <textarea
                rows={5}
                maxLength={30000}
                placeholder="Paste the discovery conversation here…"
                value={transcript}
                onChange={(event) => setTranscript(event.target.value)}
              />
            </label>
            <small>
              Confirmed requirements, instructions, resolutions and the latest
              review comment are included automatically.
            </small>
            <div className="row spread">
              <button
                disabled={
                  running ||
                  (!transcript.trim() &&
                    !project.notes.some((n) => n.kind === "REQUIREMENTS"))
                }
                onClick={start}
              >
                <Play size={15} /> {running ? "Drafting…" : "Generate SRS"}
              </button>
              {adapter === "fixture" && (
                <label className="row">
                  <input
                    type="checkbox"
                    checked={invalid}
                    onChange={(event) => setInvalid(event.target.checked)}
                  />
                  Test invalid output
                </label>
              )}
            </div>
          </>
        ))}
      {runs.map((run) => (
        <div key={run.id}>
          <Timeline run={run} />
          {role === "ADMIN" &&
            ["QUEUED", "RUNNING", "PAUSED"].includes(run.status) && (
              <div className="row">
                {[run.status === "PAUSED" ? "Resume" : "Pause", "Cancel"].map(
                  (label) => (
                    <button
                      key={label}
                      className="secondary"
                      onClick={() =>
                        save(
                          "/projects/" + project.id + "/runs/" + run.id,
                          { action: label.toLowerCase() },
                          "PUT",
                        )
                      }
                    >
                      {label}
                    </button>
                  ),
                )}
                {run.status === "PAUSED" && (
                  <small>
                    Resuming restarts drafting from the saved inputs.
                  </small>
                )}
              </div>
            )}
        </div>
      ))}
    </section>
  );
}
