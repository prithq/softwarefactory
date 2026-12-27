import { useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Plus } from "lucide-react";
import { Link } from "react-router";
import { ProcessArt, ProjectArt } from "./Illustrations";
import "@fontsource-variable/dm-sans";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./landing.css";

function Mark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 32 32"
      width="32"
      height="32"
      fill="currentColor"
    >
      <path d="M10 4h18l-5 6H12l12 8a4 4 0 0 1 1 6l-4 4H3l5-6h11L7 14a4 4 0 0 1-1-6z" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="sf-wordmark">
      <span>
        <Mark />
      </span>
      Software Factory
    </span>
  );
}

function StartLink() {
  return (
    <Link to="/new" className="sf-action">
      Start a project <ArrowUpRight size={17} />
    </Link>
  );
}

function Hero() {
  return (
    <div className="sf-hero" id="top">
      <header>
        <Wordmark />
        <nav aria-label="Main">
          <a href="#process">Process</a>
          <a href="#projects">Projects</a>
          <a href="#faq">FAQ</a>
          <Link to="/dashboard">Sign in</Link>
          <StartLink />
        </nav>
      </header>
      <div className="sf-intro">
        <h1>
          From idea to a plan
          <br />
          your team can build.
        </h1>
        <p>
          Turn a brief and discovery notes into clear, reviewable software
          requirements.
        </p>
      </div>
      <div className="sf-folds" aria-hidden="true">
        <i />
        <i />
      </div>
      <div className="sf-bottom">
        <ol aria-label="Project stages">
          {["Brief", "Draft", "Review"].map((step, i) => (
            <li key={step}>
              <span>
                <small>0{i + 1}</small>
                {step}
              </span>
              {i < 2 && <ArrowRight aria-hidden="true" strokeWidth={1.5} />}
            </li>
          ))}
        </ol>
        <div>
          <p>Tell us what you want to build.</p>
          <StartLink />
        </div>
      </div>
    </div>
  );
}

const capabilities = [
  ["Project intake", "Tell us who your product is for and what it should do."],
  [
    "Requirements drafting",
    "AI turns your brief and discovery notes into a structured plan.",
  ],
  [
    "Client review",
    "Check the sources, request changes, and approve a version.",
  ],
];

function Capabilities() {
  return (
    <section className="sf-capabilities">
      <span className="sf-tag">
        <Mark />
        Capabilities
      </span>
      <h2>
        Everything you need
        <br />
        to define the work.
      </h2>
      <div className="sf-cards">
        {capabilities.map(([title, description], index) => (
          <article key={title}>
            <h3>{title}</h3>
            <ProcessArt step={index} />
            <p>{description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

const examples = [
  {
    name: "Luna",
    type: "Studio bookings",
    requirement: "Members can reserve a studio for an available time slot.",
    question: "How late can members cancel a booking?",
  },
  {
    name: "Folio",
    type: "Design reviews",
    requirement: "Reviewers can leave comments on a specific design version.",
    question: "Who can give final approval?",
  },
];

function Gallery() {
  const [index, setIndex] = useState(0);
  const example = examples[index]!;

  function changeProject(direction: number) {
    setIndex(
      (current) => (current + direction + examples.length) % examples.length,
    );
  }

  return (
    <section id="projects" tabIndex={-1} aria-label="Example projects">
      <div className="sf-showcase">
        <div className="sf-cover" data-coral={index === 1} aria-hidden="true">
          <ProjectArt coral={index === 1} />
          <em>{example.name}</em>
        </div>
        <div className="sf-example">
          <div aria-live="polite" aria-atomic="true">
            <small>Example SRS · {example.name}</small>
            <h2>{example.type}</h2>
            <p>{example.requirement}</p>
            <small>Source · Discovery notes #2</small>
            <p className="sf-question">
              <strong>Open question</strong>
              {example.question}
            </p>
          </div>
          <div className="sf-controls">
            <span>
              0{index + 1} / 0{examples.length}
            </span>
            <button
              aria-label="Previous project"
              onClick={() => changeProject(-1)}
            >
              <ArrowLeft size={18} />
            </button>
            <button aria-label="Next project" onClick={() => changeProject(1)}>
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

const steps = [
  [
    "Share the brief",
    "Describe the problem, the people affected, and what a good outcome looks like.",
  ],
  [
    "Add discovery notes",
    "An admin or assigned employee adds the transcript of your conversation.",
  ],
  [
    "Draft the specification",
    "AI organizes the decisions into requirements, acceptance criteria, and open questions.",
  ],
  [
    "Check the details",
    "Review the draft against your priorities. Leave a comment if something needs to change.",
  ],
  [
    "Approve a version",
    "Approve the plan when it’s ready. Earlier drafts and your feedback stay on record.",
  ],
];

function Process() {
  return (
    <section id="process" tabIndex={-1}>
      <span className="sf-tag">
        <Mark />
        How it works
      </span>
      <h2>From brief to approval</h2>
      <ol className="sf-timeline">
        {steps.map(([title, copy], index) => (
          <li key={title}>
            <span className="sf-node" aria-hidden="true">
              {index + 1}
            </span>
            <div>
              <h3>{title}</h3>
              <p>{copy}</p>
              <span className="sf-pixels" aria-hidden="true" />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

const questions = [
  [
    "What is an SRS?",
    "A software requirements specification describes what the software must do, what’s outside the project scope, and how to check that the work meets the requirements.",
  ],
  [
    "Who reviews the draft?",
    "The client who created the project reviews each version. They can approve it or leave a comment requesting changes.",
  ],
  [
    "Does a project need an assigned employee?",
    "No. An admin can add discovery notes and generate the draft. If an employee is assigned, they can also handle those steps.",
  ],
  [
    "Can we record a discovery call?",
    "Live video discovery is upcoming. For now, an admin or assigned employee can paste a transcript from any source.",
  ],
];

export function Landing() {
  return (
    <main className="sf-public">
      <title>Software Factory · Project planning</title>
      <Hero />
      <Capabilities />
      <Gallery />
      <Process />
      <section id="faq" tabIndex={-1}>
        <span className="sf-tag">
          <Mark />
          FAQ
        </span>
        <h2>Frequently asked questions</h2>
        {questions.map(([question, answer]) => (
          <details key={question}>
            <summary>
              {question}
              <Plus aria-hidden="true" size={20} />
            </summary>
            <p>{answer}</p>
          </details>
        ))}
      </section>
      <footer>
        <Wordmark />
        <a href="#top">Back to top ↑</a>
      </footer>
    </main>
  );
}
