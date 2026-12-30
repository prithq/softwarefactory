import { useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Check,
  FileText,
  Box,
  FlaskConical,
  CircleCheck,
  Calendar,
  MessageSquare,
  Mic,
  Play,
  CodeXml,
  HardHat,
} from "lucide-react";
import { Link, useNavigate } from "react-router";
import "@fontsource-variable/dm-sans";
import "./landing.css";

function Mark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 42 34" fill="currentColor">
      <path
        fillRule="evenodd"
        d="M0 33v-9h7v-6h7v-6h6v6h6v-7h6v6h3V9h7v24ZM14 21v4h5v-4Zm12 0v4h5v-4ZM35 1h7v6h-7Z"
      />
    </svg>
  );
}
export function Wordmark() {
  return (
    <span className="sf-wordmark">
      <Mark />
      Software Factory
    </span>
  );
}
function Start() {
  return (
    <Link className="cta" to="/new">
      Start a project <ArrowUpRight />
    </Link>
  );
}
function Layers() {
  return (
    <div className="plates" aria-hidden="true">
      <i />
      <i />
      <i>
        <Mark />
      </i>
    </div>
  );
}

function Pipeline() {
  return (
    <div
      className="pipeline"
      role="img"
      aria-label="Brief, designs and codebase flow through Software Factory to preview, tests and release"
    >
      <div className="flow">
        {[
          ["Brief", "Designs", "Codebase"],
          ["Preview", "Tests", "Release"],
        ].map((labels, side) => (
          <div className="ports" key={side}>
            {labels.map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>
        ))}
        <svg className="wires" viewBox="0 0 600 210" aria-hidden="true">
          {[0, 1].map((side) => (
            <g
              key={side}
              transform={side ? "translate(600 0) scale(-1 1)" : undefined}
            >
              <path d="M100 41 H150 C180 41 172 72 202 72 H230 M100 105 H230" />
              <path
                d="M100 169 H150 C180 169 172 138 202 138 H230"
                stroke={side ? "var(--orange)" : undefined}
              />
            </g>
          ))}
        </svg>
        <Layers />
      </div>
    </div>
  );
}

function ModeArt({ human = false }: { human?: boolean }) {
  return (
    <div className={human ? "mode human" : "mode"} aria-hidden="true">
      <Layers />
      {human ? (
        <HardHat />
      ) : (
        <>
          <CodeXml />
          <FlaskConical />
          <Box />
        </>
      )}
    </div>
  );
}

function Hero() {
  const navigate = useNavigate();
  return (
    <>
      <header>
        <Wordmark />
        <nav>
          <a href="#process">How it works</a>
          <a href="#workspace">Workspace</a>
          <a href="#teams">Teams</a>
        </nav>
        <Start />
      </header>
      <section className="intro">
        <span className="tag">AI software development</span>
        <h1>
          From a rough brief
          <br />
          to working software.
        </h1>
        <p>
          AI agents write and test the code. You try each build and decide when
          to ship.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigate("/new", {
              state: { brief: new FormData(e.currentTarget).get("brief") },
            });
          }}
        >
          <input
            aria-label="Project brief"
            name="brief"
            maxLength={10000}
            placeholder="Build a client booking portal"
          />
          <button className="cta">
            Start building <ArrowRight />
          </button>
        </form>
      </section>
      <Pipeline />
    </>
  );
}
const checks = ["Pick a time", "Confirm booking", "Send reminder"];
function Booking() {
  const [week, setWeek] = useState(0);
  const [slot, setSlot] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const days = Array.from(
    { length: 7 },
    (_, i) => new Date(2025, 2, 10 + 7 * week + i),
  );
  const format = (day: Date) =>
    day.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return (
    <section className="booking">
      <div>
        <span className="tag">Example project</span>
        <h3>Booking portal</h3>
        <div className="week">
          <button aria-label="Previous week" onClick={() => setWeek(week - 1)}>
            <ChevronLeft />
          </button>
          {format(days[0]!)} – {format(days[6]!)}
          <button aria-label="Next week" onClick={() => setWeek(week + 1)}>
            <ChevronRight />
          </button>
        </div>
        <div className="calendar">
          {days.map((day, i) => (
            <div key={i}>
              <small>
                {day.toLocaleDateString("en-US", { weekday: "short" })}
              </small>
              {day.getDate()}
              {[0, 1, 2].map((j) => (
                <i
                  key={j}
                  className={
                    [1, 4, 3][j] === (i + (week % 7) + 7) % 7 ? "busy" : ""
                  }
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div>
        <span className="ready">● &nbsp;Ready for review</span>
        {checks.map((item) => (
          <p key={item}>
            <Check />
            {item}
          </p>
        ))}
        <button
          onClick={() => {
            setSlot("");
            setConfirmed(false);
            dialog.current?.showModal();
          }}
        >
          Open preview <ArrowUpRight />
        </button>
      </div>
      <dialog ref={dialog} aria-label="Booking preview">
        <span className="tag">Example project</span>
        <h3>{confirmed ? "Booking confirmed" : "Pick a time"}</h3>
        <p>{format(days[0]!)} · Demo appointment</p>
        {confirmed ? (
          <p>
            <Check />
            {slot} · Reminder scheduled in this demo
          </p>
        ) : (
          <>
            {["9:00 AM", "11:30 AM", "2:00 PM"].map((time) => (
              <button
                key={time}
                aria-pressed={slot === time}
                onClick={() => setSlot(time)}
              >
                {time}
              </button>
            ))}
            <button disabled={!slot} onClick={() => setConfirmed(true)}>
              Confirm booking
            </button>
          </>
        )}
        <button onClick={() => dialog.current?.close()}>Close</button>
      </dialog>
    </section>
  );
}
const stages = [
  [
    "Plan",
    "Define the scope",
    "Choose what customers can book and when.",
    ["Appointment length", "Available hours", "Cancellation rules"],
  ],
  [
    "Build",
    "Build the portal",
    "Agents turn your brief into a working booking flow.",
    ["Calendar view", "Booking form", "Reminder emails"],
  ],
  [
    "Review",
    "Try the build",
    "Book a test appointment before your customers do.",
    ["Calendar sync", "Double-booking check", "Email confirmation"],
  ],
] as const;
function Process() {
  const [step, select] = useState(2);
  const [approved, approve] = useState(false);
  const [, title, description, items] = stages[step]!;
  return (
    <section id="process">
      <span className="tag">How it works</span>
      <h2>You set the scope. Agents build it.</h2>
      <p>
        Describe what you need, and our agents plan, build, test, and hand over
        a working release for your approval.
      </p>
      <div className="steps">
        <div>
          {stages.map(([name], i) => (
            <button
              key={name}
              aria-pressed={step === i}
              onClick={() => select(i)}
            >
              0{i + 1} <b>{name}</b>
            </button>
          ))}
        </div>
        <div className="scene">
          <div>
            <strong>
              <Mark />
              Booking portal
            </strong>
            <small>
              {
                ["Project scope", "In development", "Release candidate 03"][
                  step
                ]
              }
            </small>
            {items.map((item) => (
              <p key={item}>
                <Check />
                {item}
              </p>
            ))}
            <button
              className="cta"
              onClick={() =>
                step === 2 ? approve(!approved) : select(step + 1)
              }
            >
              {step === 2 && approved
                ? "Approved · Reset demo"
                : ["Start build", "Review build", "Approve release"][step]}{" "}
              <ArrowRight />
            </button>
          </div>
        </div>
        <div>
          <small>0{step + 1} / 03</small>
          <h3>{title}</h3>
          <p>{description}</p>
        </div>
      </div>
      <div className="features">
        {[FileText, Box, FlaskConical, CircleCheck].map((Icon, i) => (
          <div key={i}>
            <Icon />
            {
              [
                "Project brief",
                "Isolated build",
                "Test results",
                "Your approval",
              ][i]
            }
          </div>
        ))}
      </div>
    </section>
  );
}
function Workspace() {
  return (
    <section id="workspace">
      <span className="tag">Workspace</span>
      <h2>Follow the work as it happens.</h2>
      <p>
        Stay in the loop with a live workspace. Give feedback, see updates, and
        keep everything moving forward.
      </p>
      <div className="columns">
        <article>
          <small>[ Collaboration ]</small>
          <h3>Talk to your team</h3>
          <p>
            Share ideas, ask for changes, and give direction in plain language.
            Our agents turn it into work.
          </p>
          <div>
            <MessageSquare />
            Add a 15-minute buffer between bookings.
          </div>
          <div>
            <Mic />
            <span className="wave" />
            0:12
          </div>
        </article>
        <article>
          <small>[ Activity ]</small>
          <h3>Track each change</h3>
          <p>
            See what’s shipped, what’s tested, and what’s ready for your review.
            A clear record, in real time.
          </p>
          {[Calendar, FlaskConical, Play].map((Icon, i) => (
            <div key={i}>
              <Icon />
              {["Calendar updated", "Tests passed", "Preview ready"][i]}
              <small>{[4, 12, 18][i]}m ago</small>
            </div>
          ))}
        </article>
      </div>
    </section>
  );
}
export function Landing() {
  return (
    <main className="sf-public factory" id="top">
      <div className="sheet">
        <Hero />
        <Booking />
        <Process />
        <Workspace />
        <section id="teams">
          <span className="tag">Delivery modes</span>
          <h2>Choose who builds with you.</h2>
          <div className="columns">
            <article>
              <ModeArt />
              <h3>AI agents</h3>
              <p>Agents plan, code and test. You review each release.</p>
              <Link className="cta" to="/new">
                Start with AI <ArrowRight />
              </Link>
            </article>
            <article>
              <ModeArt human />
              <h3>AI + engineers</h3>
              <p>
                Engineers join the build to review code and resolve complex
                issues.
              </p>
              <Link
                className="cta"
                to="/new"
                state={{
                  brief: "I’d like to work with engineers on this project. ",
                }}
              >
                Talk to the team <ArrowRight />
              </Link>
            </article>
          </div>
        </section>
        <section className="finish">
          <Mark />
          <h2>What do you want to build?</h2>
          <Start />
        </section>
        <footer>
          <Wordmark />
          <div>
            <b>Product</b>
            <a href="#process">How it works</a>
            <a href="#teams">Delivery modes</a>
          </div>
          <div>
            <b>Workspace</b>
            <Link to="/dashboard">Sign in</Link>
            <Link to="/new">Start a project</Link>
          </div>
          <div>
            <b>Explore</b>
            <a href="#workspace">Workspace tour</a>
            <a href="#top">Back to top</a>
          </div>
        </footer>
      </div>
    </main>
  );
}
