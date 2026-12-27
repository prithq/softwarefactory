import { useState } from "react";
import { Check, FileText } from "lucide-react";
import type { Draft, Project, Srs } from "@sf/contracts";
import type { Save } from "./api";

export function status(draft?: Draft) {
  if (!draft) return "Brief received";
  if (!draft.review) return "Awaiting review";
  return draft.review.decision === "APPROVED"
    ? "Approved"
    : "Changes requested";
}

const sections = {
  scopeIn: "In scope",
  scopeOut: "Out of scope",
  functional: "Functional requirements",
  nonFunctional: "Non-functional requirements",
  acceptanceCriteria: "Acceptance criteria",
  assumptions: "Assumptions",
  openQuestions: "Open questions",
};

function Specification({ content }: { content: Srs }) {
  return (
    <article>
      <h3>Project summary</h3>
      <p>{content.summary}</p>
      {Object.entries(sections).map(([key, title]) => {
        const items = content[key as keyof typeof sections];
        return (
          <section key={key}>
            <h3>{title}</h3>
            {!items.length && <p className="muted">None recorded</p>}
            <ul>
              {items.map((item, index) => (
                <li key={index}>
                  {typeof item === "string" ? (
                    item
                  ) : (
                    <>
                      {item.text}{" "}
                      <small>
                        Sources {item.sources.map((id) => "#" + id).join(", ")}
                      </small>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </article>
  );
}

function ReviewForm({ path, save }: { path: string; save: Save }) {
  const [comment, setComment] = useState("");
  return (
    <section>
      <label>
        Review comment
        <textarea
          value={comment}
          maxLength={2000}
          onChange={(event) => setComment(event.target.value)}
          placeholder="Required when requesting changes"
        />
      </label>
      <div className="row">
        <button onClick={() => save(path, { decision: "APPROVED" })}>
          <Check size={16} /> Approve version
        </button>
        <button
          className="secondary"
          disabled={!comment.trim()}
          onClick={() => save(path, { decision: "CHANGES_REQUESTED", comment })}
        >
          Request changes
        </button>
      </div>
    </section>
  );
}

export function DraftHistory({
  project,
  client,
  save,
}: {
  project: Project;
  client: boolean;
  save: Save;
}) {
  const [selected, setSelected] = useState("");
  const draft =
    project.drafts.find((item) => item.id === selected) ?? project.drafts[0];
  if (!draft)
    return (
      <p className="muted">
        The first specification will appear here after drafting.
      </p>
    );

  return (
    <section>
      <div className="row spread">
        <h2>
          <FileText size={19} /> Requirements
        </h2>
        <select
          aria-label="Draft version"
          value={draft.id}
          onChange={(event) => setSelected(event.target.value)}
        >
          {project.drafts.map((item) => (
            <option key={item.id} value={item.id}>
              Version {item.version} · {status(item)}
            </option>
          ))}
        </select>
      </div>
      <div className="row">
        <span className="badge">
          {draft.adapter === "fixture" ? "Fixture output" : "OpenAI"}
        </span>
        <small>{new Date(draft.createdAt).toLocaleString()}</small>
      </div>
      <Specification content={draft.content} />
      {draft.review && (
        <blockquote>
          <strong>{status(draft)}</strong> ·{" "}
          {new Date(draft.review.createdAt).toLocaleString()}
          <p>{draft.review.comment}</p>
        </blockquote>
      )}
      {client && !draft.review && (
        <ReviewForm
          key={draft.id}
          save={save}
          path={"/projects/" + project.id + "/drafts/" + draft.id + "/review"}
        />
      )}
    </section>
  );
}
