"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { useAuth } from "./AuthProvider";
import { useData } from "./DataProvider";
import { DueLabel, Icon, Modal, PROJECT_STATUS_DOT, TASK_STATUS_COLORS, cx } from "./ui";
import { goFromModal } from "@/lib/modalHistory";
import { taskTitle } from "@/lib/project-utils";

type Hit = { key: string; href: string; title: string; sub: string; due?: string; done: boolean; dot: string; icon: string; group: "nav.projects" | "nav.tasks" };

/** 全站搜索：项目、客户、任务 */
export function GlobalSearch({ onClose }: { onClose: () => void }) {
  const { t, lang } = useAuth();
  const { projects, tasks } = useData();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const hits = useMemo<Hit[]>(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const match = (s: string) => words.every((w) => s.toLowerCase().includes(w));
    const closed = (s: string) => s === "done" || s === "cancelled";
    const order = (a: Hit, b: Hit) => Number(a.done) - Number(b.done) || (a.due || "9").localeCompare(b.due || "9");
    const ps = projects
      .filter((p) => (words.length ? match(`${p.name} ${p.client}`) : !closed(p.status)))
      .map<Hit>((p) => ({
        key: `p:${p.id}`,
        href: `/projects/${p.id}`,
        title: p.name,
        sub: [p.client, t(`status.${p.status}`)].filter(Boolean).join(" · "),
        due: p.dueDate,
        done: closed(p.status),
        dot: PROJECT_STATUS_DOT[p.status],
        icon: "folder",
        group: "nav.projects",
      }))
      .sort(order);
    if (!words.length) return ps.slice(0, 6);
    const client = new Map(projects.map((p) => [p.id, p.client]));
    const ts = tasks
      .filter((x) => match(`${taskTitle(x, lang)} ${x.projectName} ${client.get(x.projectId) ?? ""}`))
      .map<Hit>((x) => ({
        key: `t:${x.id}`,
        href: `/tasks?task=${x.id}`,
        title: taskTitle(x, lang),
        sub: [x.projectName || t("task.kind.routine"), t(x.status === "done" ? "status.taskDone" : `status.${x.status}`)].join(" · "),
        due: x.due,
        done: x.status === "done",
        dot: TASK_STATUS_COLORS[x.status][2],
        icon: "check",
        group: "nav.tasks",
      }))
      .sort(order);
    return [...ps.slice(0, 8), ...ts.slice(0, 20)];
  }, [q, projects, tasks, t, lang]);

  const go = (h: Hit) => {
    goFromModal(router, h.href);
    onClose();
  };
  const step = (n: number) => {
    if (!hits.length) return;
    const next = (sel + n + hits.length) % hits.length;
    setSel(next);
    listRef.current?.querySelectorAll("[role=option]")[next]?.scrollIntoView({ block: "nearest" });
  };

  return (
    <Modal open onClose={onClose} title={t("search.title")}>
      <label className="relative flex items-center flex-none mt-1">
        <span className="sr-only">{t("search.ph")}</span>
        <span aria-hidden="true" className="absolute left-3.5 text-faint pointer-events-none">
          <Icon name="search" size={17} />
        </span>
        <input
          data-autofocus
          type="search"
          enterKeyHint="go"
          role="combobox"
          aria-expanded="true"
          aria-controls="global-search-list"
          aria-activedescendant={hits[sel] ? `gs-${sel}` : undefined}
          className="field !rounded-full !pl-10 !pr-4 !bg-well !border-transparent"
          placeholder={t("search.ph")}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setSel(0);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              step(e.key === "ArrowDown" ? 1 : -1);
            } else if (e.key === "Enter" && hits[sel]) {
              e.preventDefault();
              go(hits[sel]);
            }
          }}
        />
      </label>
      <div ref={listRef} id="global-search-list" role="listbox" aria-label={t("search.title")} className="flex flex-col gap-0.5 min-h-[260px]">
        {hits.length === 0 && <p role="status" className="m-0 py-8 text-center text-[13px] text-muted">{t("search.empty")}</p>}
        {hits.map((h, i) => (
          <div key={h.key} role="presentation">
            {(i === 0 || hits[i - 1].group !== h.group) && (
              <div className="px-3 pt-2 pb-1 text-[12px] font-semibold text-muted">{q.trim() ? t(h.group) : t("search.recent")}</div>
            )}
            <div
              id={`gs-${i}`}
              role="option"
              aria-selected={i === sel}
              onClick={() => go(h)}
              onMouseMove={() => i !== sel && setSel(i)}
              className={cx("min-h-[52px] px-3 py-2 rounded-[14px] flex items-center gap-3 cursor-pointer", i === sel && "bg-well", h.done && "opacity-60")}
            >
              <span aria-hidden="true" className="flex-none text-muted">
                <Icon name={h.icon} size={17} />
              </span>
              <span className="flex-1 min-w-0 flex flex-col">
                <span className="text-[14px] font-medium truncate">{h.title}</span>
                <span className="flex items-center gap-1.5 text-[12px] text-muted min-w-0">
                  <span aria-hidden="true" className="w-1.5 h-1.5 flex-none rounded-full" style={{ background: h.dot }} />
                  <span className="truncate">{h.sub}</span>
                </span>
              </span>
              {h.due && <DueLabel date={h.due} done={h.done} className="text-[12px] flex-none" />}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}
