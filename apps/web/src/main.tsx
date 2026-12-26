import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router";
import { healthSchema } from "@sf/contracts";
import { Card, CardContent } from "@/components/ui/card";
import "./styles.css";

const indicators = {
  Loading: "animate-pulse bg-indigo-500",
  Connected: "bg-emerald-500",
  Unavailable: "bg-rose-500",
};
function Home() {
  const [status, setStatus] = useState<keyof typeof indicators>("Loading");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function check() {
      try {
        const response = await fetch("/api/health", {
          cache: "no-store",
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(5000),
          ]),
        });
        if (
          !response.ok ||
          !healthSchema.safeParse(await response.json()).success
        )
          throw new Error("Health check failed");
        if (!controller.signal.aborted) setStatus("Connected");
      } catch {
        if (!controller.signal.aborted) setStatus("Unavailable");
      }
    }
    void check();
    return () => controller.abort();
  }, [attempt]);
  return (
    <main className="grid min-h-dvh place-items-center p-5">
      <Card className="w-full max-w-md py-8 shadow-lg shadow-slate-200/60">
        <CardContent className="space-y-7 px-8">
          <div className="flex items-center gap-3">
            <svg
              aria-hidden="true"
              viewBox="0 0 32 32"
              className="size-11 rounded-xl bg-indigo-600 p-2"
              fill="none"
              stroke="white"
              strokeWidth="2"
              strokeLinejoin="round"
            >
              <path d="m3 10 13-7 13 7-13 7zM3 16l13 7 13-7M3 22l13 7 13-7" />
            </svg>
            <h1 className="text-2xl font-semibold tracking-tight">
              Software Factory
            </h1>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-y border-border py-5 text-sm">
            <span className="text-slate-600">API connection</span>
            <span role="status" className="flex items-center gap-2 font-medium">
              <span className={"size-2.5 rounded-full " + indicators[status]} />
              {status}
            </span>
          </div>
          <button
            className="w-full cursor-pointer rounded-lg bg-indigo-600 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            disabled={status === "Loading"}
            onClick={() => {
              setStatus("Loading");
              setAttempt((n) => n + 1);
            }}
          >
            Check again
          </button>
        </CardContent>
      </Card>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <Routes>
      <Route path="/" element={<Home />} />
    </Routes>
  </BrowserRouter>,
);
