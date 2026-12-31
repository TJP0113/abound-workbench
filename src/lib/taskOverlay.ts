import { useSyncExternalStore } from "react";
import type { Task } from "./types";

/** 还没写进数据库、但画面上要先显示的任务改动（例：日常事务标为完成后的撤销时间） */
type Overlay = Readonly<Record<string, Partial<Task>>>;

const EMPTY: Overlay = {};
let current: Overlay = EMPTY;
const subs = new Set<() => void>();

export function setOverlay(id: string, patch: Partial<Task> | null) {
  const next = { ...current };
  if (patch) next[id] = patch;
  else delete next[id];
  current = next;
  subs.forEach((f) => f());
}

export function useTaskOverlay(): Overlay {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => current,
    () => EMPTY
  );
}
