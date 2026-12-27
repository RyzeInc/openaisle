"use client";

/**
 * Notes what went wrong on this phone, so it can be fixed without a screenshot.
 * Says what happened, never to whom. Kept on the phone until there's signal.
 */

import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";
import { tidyDetail, type ProblemKind } from "./problemKinds";

interface Problem {
  kind: ProblemKind;
  where: string;
  detail?: string;
  version?: string;
}

const WAITING_KEY = "oa_problems";
const MAX_WAITING = 40;
/** The same thing over and over in one visit is one problem. */
const reported = new Map<string, number>();

const load = (): Problem[] => {
  try {
    return JSON.parse(localStorage.getItem(WAITING_KEY) ?? "[]");
  } catch {
    return [];
  }
};
const store = (waiting: Problem[]) => {
  try {
    if (waiting.length) localStorage.setItem(WAITING_KEY, JSON.stringify(waiting.slice(-MAX_WAITING)));
    else localStorage.removeItem(WAITING_KEY);
  } catch {
    // Nowhere to keep them. Losing one is fine.
  }
};

let sending = false;
async function send() {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (sending || !url || !navigator.onLine) return;
  sending = true;
  try {
    const convex = new ConvexHttpClient(url);
    for (let next = load()[0]; next; next = load()[0]) {
      await convex.mutation(api.problems.report, next);
      store(load().slice(1));
    }
  } catch {
    // Still waiting, for the next time.
  } finally {
    sending = false;
  }
}

export function reportProblem(kind: ProblemKind, where: string, detail?: unknown): void {
  if (typeof window === "undefined") return;
  const said = detail instanceof Error ? `${detail.name}: ${detail.message}` : detail === undefined ? undefined : String(detail);
  const problem: Problem = { kind, where, detail: tidyDetail(said), version: process.env.NEXT_PUBLIC_VERSION };
  const key = JSON.stringify([kind, where, problem.detail]);
  const times = (reported.get(key) ?? 0) + 1;
  reported.set(key, times);
  if (times > 3) return;
  store([...load(), problem]);
  void send();
}

/** Watches for broken screens, and sends what was kept while offline. */
export function watchForProblems(): () => void {
  const onError = (e: ErrorEvent) => {
    // Browser extensions and cross-site scripts say nothing useful.
    if (!e.message || e.message === "Script error." || /ResizeObserver/.test(e.message)) return;
    reportProblem("crash", location.pathname, `${e.message} ${e.filename?.split("/").pop() ?? ""}:${e.lineno}`);
  };
  const onRejection = (e: PromiseRejectionEvent) => {
    if ((e.reason as Error)?.name === "AbortError") return;
    reportProblem("crash", location.pathname, e.reason);
  };
  const onOnline = () => void send();
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);
  window.addEventListener("online", onOnline);
  void send();
  return () => {
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onRejection);
    window.removeEventListener("online", onOnline);
  };
}
