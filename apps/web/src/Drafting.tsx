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
      <details>
        <summary>Saved transcript</summary>
        <p>{run.transcript}</p>
      </details>
    </details>
  );
}

export function Drafting({
  project,
  adapter,
  save,
}: {
  project: Project;
  adapter: string;
  save: Save;
}) {
  const runs = project.runs ?? [];
  const [transcript, setTranscript] = useState(runs[0]?.transcript ?? "");
  const [invalid, setInvalid] = useState(false);
  const running = runs.some((run) => run.status === "RUNNING");

  async function start() {
    await save("/projects/" + project.id + "/runs", { transcript, invalid });
    setInvalid(false);
  }

  return (
    <section className="drafting">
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
      <div className="row spread">
        <button disabled={running || !transcript.trim()} onClick={start}>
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
      {runs.length > 0 && <h3>Drafting runs</h3>}
      {runs.map((run) => (
        <Timeline key={run.id} run={run} />
      ))}
    </section>
  );
}
