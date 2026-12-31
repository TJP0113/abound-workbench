/**
 * 延后执行：给「撤销」留几秒时间（发通知、同步日历、完成日常事务）。
 * 同一个 key 再次排入会取代之前的；切到别的画面或关闭网页时立即执行，不会漏掉。
 */
type Job = { timer: ReturnType<typeof setTimeout>; run: () => unknown };

export const UNDO_MS = 5000;
const jobs = new Map<string, Job>();

export function defer(key: string, run: () => unknown, ms: number = UNDO_MS + 500) {
  cancelDeferred(key);
  const timer = setTimeout(() => {
    jobs.delete(key);
    run();
  }, ms);
  jobs.set(key, { timer, run });
}

/** 取消还没执行的工作；已经执行过则返回 false */
export function cancelDeferred(key: string): boolean {
  const j = jobs.get(key);
  if (!j) return false;
  clearTimeout(j.timer);
  jobs.delete(key);
  return true;
}

export async function flushDeferred() {
  const list = [...jobs.values()];
  jobs.clear();
  await Promise.allSettled(
    list.map((j) => {
      clearTimeout(j.timer);
      return j.run();
    })
  );
}

if (typeof window !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushDeferred();
  });
  window.addEventListener("pagehide", () => flushDeferred());
}
