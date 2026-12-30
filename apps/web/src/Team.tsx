import { useState } from "react";
import type { Session, Project } from "@sf/contracts";
import { request, type Save } from "./api";
import { Card, CardContent } from "@/components/ui/card";

export function Directory({ session, save }: { session: Session; save: Save }) {
  const [search, setSearch] = useState("");
  const matches = (person: { name: string; email: string }) =>
    [person.name, person.email].some((value) =>
      value.toLowerCase().includes(search.trim().toLowerCase()),
    );
  const employees = session.employees.filter(matches);
  const clients = session.clients.filter(matches);
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  return (
    <details id="people" className="directory">
      <summary>
        People · {session.clients.length}{" "}
        {session.clients.length === 1 ? "client" : "clients"} ·{" "}
        {session.employees.length}{" "}
        {session.employees.length === 1 ? "employee" : "employees"}
      </summary>
      <Card>
        <CardContent>
          <h3>Invite an employee</h3>
          <form
            className="row"
            onSubmit={async (event) => {
              event.preventDefault();
              setLink("");
              setError("");
              try {
                const { token } = await request<{ token: string }>(
                  "/team/invite",
                  Object.fromEntries(new FormData(event.currentTarget)),
                );
                setLink(location.origin + "/signup#invite=" + token);
              } catch (e) {
                setError(e instanceof Error ? e.message : "Unable to invite");
              }
            }}
          >
            <input
              name="email"
              type="email"
              required
              placeholder="Employee email"
              aria-label="Employee email"
            />
            <button>Create invite link</button>
          </form>
          {error && <p role="alert">{error}</p>}
          {link && (
            <label>
              Share privately with the invitee. Expires in 24 hours.
              <input
                aria-label="Invite link"
                readOnly
                onFocus={(e) => e.target.select()}
                value={link}
              />
            </label>
          )}
          <label>
            Find people
            <input
              type="search"
              placeholder="Search by name or email"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <h3>Employees</h3>
          {!employees.length && (
            <small>
              {search
                ? "No matching employees"
                : "Invite an employee to start assigning projects."}
            </small>
          )}
          {employees.map((member) => (
            <div className="row spread member" key={member.id}>
              <span>
                {member.name} · {member.email}
              </span>
              <button
                className="secondary"
                onClick={() =>
                  save(
                    "/team/" + member.id,
                    { disabled: !member.disabled },
                    "PUT",
                  )
                }
              >
                {member.disabled ? "Enable" : "Disable"}
              </button>
            </div>
          ))}
          <small>
            Disabling an employee ends their sessions and clears their
            assignments.
          </small>
          <h3>Clients</h3>
          {!clients.length && (
            <small>{search ? "No matching clients" : "No clients yet."}</small>
          )}
          {clients.map((member) => (
            <p key={member.id}>
              {member.name} · {member.email}
            </p>
          ))}
        </CardContent>
      </Card>
    </details>
  );
}

export function Assignments({
  project,
  session,
  save,
}: {
  project: Project;
  session: Session;
  save: Save;
}) {
  const ids = project.employees.map((e) => e.id);
  const team = project.employees.map((e) => e.name).join(", ") || "Unassigned";
  if (session.user.role !== "ADMIN") return <small>Team · {team}</small>;
  return (
    <details>
      <summary>Assigned employees · {team}</summary>
      {session.employees
        .filter((e) => !e.disabled)
        .map((member) => (
          <label className="row" key={member.id}>
            <input
              type="checkbox"
              checked={ids.includes(member.id)}
              onChange={(e) =>
                save(
                  "/projects/" + project.id + "/employees",
                  {
                    ids: e.target.checked
                      ? [...ids, member.id]
                      : ids.filter((id) => id !== member.id),
                  },
                  "PUT",
                )
              }
            />
            {member.name} · {member.email}
          </label>
        ))}
      {!session.employees.length && (
        <small>Invite employees in People above.</small>
      )}
    </details>
  );
}
