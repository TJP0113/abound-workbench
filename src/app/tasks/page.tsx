"use client";

import { Suspense, useEffect, useMemo, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { useFeedback } from "@/components/Feedback";
import { useData } from "@/components/DataProvider";
import { TopBar } from "@/components/AppShell";
import { TaskForm } from "@/components/TaskForm";
import { DueQuick } from "@/components/DueQuick";
import { TaskActions, TaskKindTag } from "@/components/TaskBits";
import { Avatar, Button, DueLabel, Icon, PRIORITY_COLORS, PageHeader, ProgressBar, TASK_STATUS_COLORS, cx } from "@/components/ui";
import { useActions } from "@/lib/actions";
import { useStickyState } from "@/lib/useStickyState";
import { useTaskMoves } from "@/lib/useTaskMoves";
import { taskTitle } from "@/lib/project-utils";
import { addDays, todayStr, weekStart } from "@/lib/dates";
import { useBoardDrag } from "@/lib/useBoardDrag";
import type { Task, TaskStatus } from "@/lib/types";

const COLUMNS: TaskStatus[] = ["todo", "doing", "review", "revise", "done"];
const ROUTINE = "__routine__";

type CardBind = {
  onPointerDown: (e: ReactPointerEvent<HTMLElement>) => void;
  onClickCapture: (e: ReactMouseEvent) => void;
};

function TaskCard({ task, onOpen, bind, dim, ghost }: { task: Task; onOpen: () => void; bind?: CardBind; dim?: boolean; ghost?: boolean }) {
  const { t, lang } = useAuth();
  const { memberName, members } = useData();
  const done = task.status === "done";
  const subDone = task.subtasks.filter((s) => s.done).length;
  return (
    <article
      {...bind}
      data-task-card={ghost ? undefined : task.id}
      className={cx(
        "bg-white rounded-[16px] p-3.5 flex flex-col gap-2.5 select-none cursor-grab active:cursor-grabbing [-webkit-touch-callout:none] transition-opacity",
        dim && "opacity-40",
        ghost && "cursor-grabbing shadow-[0_18px_30px_rgba(40,30,20,.2)]"
      )}
    >
      <div className="flex justify-between items-center gap-2">
        <TaskKindTag task={task} />
        <span className="text-[12px] font-bold" style={{ color: PRIORITY_COLORS[task.priority] }}>
          {t(`pri.${task.priority}`)}
        </span>
      </div>
      <button type="button" onClick={onOpen} className="text-left flex flex-col gap-1 cursor-pointer">
        <h3 className={cx("m-0 text-[14px] font-medium leading-snug", done && "line-through text-muted")}>{taskTitle(task, lang)}</h3>
        {task.projectName && <span className="text-[12px] text-muted">{task.projectName}</span>}
      </button>
      {task.status === "revise" && task.reviewNote && (
        <div className="text-[12px] leading-relaxed text-ink-2 bg-[#FCF1F1] rounded-lg px-2.5 py-2">
          <span className="text-danger font-medium">{t("dash.revisionNote")}</span>
          {task.reviewNote}
        </div>
      )}
      {task.subtasks.length > 0 && (
        <div className="flex flex-col gap-1">
          <span className="text-[12px] text-muted">{t("task.subtaskCount", { a: subDone, b: task.subtasks.length })}</span>
          <ProgressBar pct={(subDone / task.subtasks.length) * 100} color="#2D45C8" />
        </div>
      )}
      <div className="flex justify-between items-center gap-2 pt-2.5 border-t border-line-soft">
        <div className="flex items-center gap-1.5 text-[12px] text-ink-2 min-w-0">
          {task.assigneeEmails.slice(0, 3).map((e) => (
            <Avatar key={e} email={e} name={members.find((m) => m.email === e)?.name ?? e} size={22} />
          ))}
          <span className="truncate">{task.assigneeEmails.map(memberName).join("、")}</span>
        </div>
        {ghost ? <DueLabel date={task.due} done={done} className="text-[12px]" /> : <DueQuick task={task} tight className="text-[12px]" />}
      </div>
      {!ghost && <TaskActions task={task} />}
    </article>
  );
}

/** 每栏底部的「+ 新增任务」：直接输入名称，按 Enter 连续添加（管理员） */
function QuickAdd({ status }: { status: TaskStatus }) {
  const { t, member } = useAuth();
  const { toast } = useFeedback();
  const { projects, members } = useData();
  const { createTask } = useActions();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState("");
  const [target, setTarget] = useState(ROUTINE);
  const [busy, setBusy] = useState(false);
  const openProjects = projects.filter((p) => p.status !== "cancelled" && p.status !== "done");

  const open = () => {
    setTarget(openProjects[0]?.id ?? ROUTINE);
    setEditing(true);
  };
  const close = () => {
    setEditing(false);
    setTitle("");
  };

  const submit = async () => {
    const name = title.trim();
    if (!name || busy) return;
    setBusy(true);
    try {
      const due = addDays(todayStr(), 3);
      if (target === ROUTINE) {
        const assignees = member ? [member.email] : [];
        const admins = members.filter((m) => m.role === "admin" && m.active).map((m) => m.email);
        await createTask({
          kind: "routine",
          repeat: "none",
          projectId: "",
          projectName: "",
          memberEmails: Array.from(new Set([...assignees, ...admins])),
          title: name,
          description: "",
          assigneeEmails: assignees,
          due,
          priority: "medium",
          status,
          subtasks: [],
          note: "",
        });
      } else {
        const proj = openProjects.find((p) => p.id === target);
        if (!proj) return;
        const assignees = member && proj.memberEmails.includes(member.email) ? [member.email] : [];
        await createTask({
          kind: "project",
          projectId: proj.id,
          projectName: proj.name,
          serviceType: proj.services[0]?.type,
          memberEmails: proj.memberEmails,
          title: name,
          description: "",
          assigneeEmails: assignees,
          due,
          priority: "medium",
          status,
          subtasks: [],
          note: "",
        });
      }
      setTitle("");
    } catch (e) {
      console.error(e);
      toast(t("err.generic"));
    } finally {
      setBusy(false);
    }
  };

  if (!editing)
    return (
      <button
        type="button"
        onClick={open}
        className="w-full h-10 rounded-[14px] px-3 flex items-center gap-2 text-[13px] text-muted hover:bg-white/60 cursor-pointer"
      >
        <Icon name="plus" size={14} />
        {t("task.quickAdd")}
      </button>
    );

  return (
    <div className="bg-white rounded-[16px] p-3 flex flex-col gap-2">
      <input
        autoFocus
        className="field"
        placeholder={t("task.quickAddPh")}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            submit();
          } else if (e.key === "Escape") close();
        }}
      />
      <select className="field" value={target} onChange={(e) => setTarget(e.target.value)} aria-label={t("task.quickAddTarget")}>
        {openProjects.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
        <option value={ROUTINE}>{t("task.quickAddRoutine")}</option>
      </select>
      <div className="flex gap-2 justify-end">
        <Button size="sm" variant="ghost" onClick={close}>
          {t("common.cancel")}
        </Button>
        <Button size="sm" variant="primary" disabled={!title.trim() || busy} onClick={submit}>
          {t("task.quickAddBtn")}
        </Button>
      </div>
    </div>
  );
}

function TasksInner() {
  const { t, lang, isAdmin, member } = useAuth();
  const [loadOpen, setLoadOpen] = useState(false); // 手机上「本周工作量」默认收起
  const { tasks, members } = useData();
  const moves = useTaskMoves();
  const params = useSearchParams();
  const [who, setWho] = useStickyState<string>("tasks.who", isAdmin ? "all" : "mine");
  const [form, setForm] = useState<{ task?: Task; routine?: boolean } | null>(null);
  const [mobileCol, setMobileCol] = useStickyState<TaskStatus>("tasks.col", "todo");
  const [kind, setKind] = useStickyState<"all" | "project" | "routine">("tasks.kind", "all");
  const [q, setQ] = useStickyState<string>("tasks.q", "");
  const [only, setOnly] = useStickyState<"" | "review" | "overdue">("tasks.only", ""); // 从仪表盘的「待审核 / 逾期」进来
  const [showAllDone, setShowAllDone] = useState(false);
  const today = todayStr();

  // 从通知打开指定任务
  useEffect(() => {
    const id = params.get("task");
    if (!id) return;
    const tk = tasks.find((x) => x.id === id);
    if (!tk) return;
    // 先把网址改回 /tasks，返回时才不会又打开一次
    window.history.replaceState(null, "", "/tasks");
    setForm({ task: tk });
  }, [params, tasks]);

  // 从仪表盘进来：只显示待审核或逾期的任务
  useEffect(() => {
    const v = params.get("only");
    if (v !== "review" && v !== "overdue") return;
    window.history.replaceState(null, "", "/tasks");
    setOnly(v);
    setWho("all");
    setKind("all");
    setQ("");
    const first = v === "review" ? "review" : COLUMNS.find((c) => tasks.some((x) => x.status === c && c !== "done" && x.due < today));
    if (first) setMobileCol(first);
  }, [params, tasks, today, setOnly, setWho, setKind, setQ, setMobileCol]);

  // 先按负责人与搜索筛选（用于类型数量），再按类型
  const byWho = tasks.filter((x) => {
    if (only === "review" && x.status !== "review") return false;
    if (only === "overdue" && (x.status === "done" || x.due >= today)) return false;
    if (q && !`${taskTitle(x, lang)} ${x.projectName}`.toLowerCase().includes(q.toLowerCase())) return false;
    if (who === "all") return true;
    if (who === "mine") return !!member && x.assigneeEmails.includes(member.email);
    return x.assigneeEmails.includes(who);
  });
  const kindCount = {
    all: byWho.length,
    project: byWho.filter((x) => x.kind !== "routine").length,
    routine: byWho.filter((x) => x.kind === "routine").length,
  };
  const filtered = byWho.filter((x) => {
    if (kind === "routine" && x.kind !== "routine") return false;
    if (kind === "project" && x.kind === "routine") return false;
    return true;
  });

  const load = useMemo(() => {
    const we = addDays(weekStart(today), 6);
    const map: Record<string, number> = {};
    for (const x of tasks) {
      if (x.status === "done" || x.due > we) continue;
      for (const e of x.assigneeEmails) map[e] = (map[e] || 0) + 1;
    }
    return map;
  }, [tasks, today]);

  // 与原有权限规则一致：日常事务不经审核；员工只能在 待开始 / 进行中 / 待审核 之间移动
  const canMove = (tk: Task, target: string) => {
    const status = target as TaskStatus;
    if (tk.status === status) return false;
    const mine = !!member && tk.assigneeEmails.includes(member.email);
    if (tk.kind === "routine") return (isAdmin || mine) && status !== "review" && status !== "revise";
    return isAdmin || (mine && ["todo", "doing", "review"].includes(status));
  };

  const moveTask = async (tk: Task, target: string) => {
    const status = target as TaskStatus;
    if (!canMove(tk, target)) return;
    if (tk.kind === "routine") {
      if (status === "done") {
        moves.complete(tk);
        return;
      }
      await moves.move(tk, status);
      return;
    }
    // 打回需要填写修改要点，打开表单处理
    if (status === "revise") {
      setForm({ task: tk });
      return;
    }
    await moves.move(tk, status);
  };

  const { bind, view, swallowAfterDrag } = useBoardDrag<Task>(canMove, moveTask);

  const closeForm = () => {
    setForm(null);
  };

  const active = members.filter((m) => m.active);
  const hot = (col: TaskStatus) => !!view && view.over === col && view.allowed;

  return (
    <>
      <PageHeader
        title={t("task.title")}
        sub={t("task.hint")}
        actions={
          <>
            <TopBar />
            {isAdmin && (
              <>
                <Button className="max-md:hidden" onClick={() => setForm({ routine: true })}>
                  <Icon name="plus" size={16} />
                  {t("task.newRoutine")}
                </Button>
                <Button className="max-md:hidden" variant="primary" onClick={() => setForm({})}>
                  <Icon name="plus" size={16} />
                  {t("task.new")}
                </Button>
              </>
            )}
          </>
        }
      />

      {/* 顶部筛选条（与项目页同款）：第一条为任务类型，第二条为搜索与负责人 */}
      <section aria-label={t("proj.filters")} className="bg-card rounded-[22px] p-1.5 flex flex-col">
        <div role="group" aria-label={t("task.typeFilter")} className="flex gap-1 max-md:flex-wrap md:overflow-x-auto [scrollbar-width:none] [&>*]:flex-none p-1.5 -m-1.5 pb-2.5 -mb-2.5">
          {(
            [
              ["all", t("common.all"), null],
              ["project", t("task.kind.project"), "#2D45C8"],
              ["routine", t("task.kind.routine"), "#6E6962"],
            ] as const
          ).map(([k, label, dot]) => {
            const on = kind === k;
            return (
              <button
                key={k}
                type="button"
                aria-pressed={on}
                onClick={() => setKind(k)}
                className={cx(
                  "h-9 px-3.5 rounded-full text-[13px] font-medium cursor-pointer flex items-center gap-2 transition-colors",
                  on ? "bg-brand text-white shadow-[0_4px_10px_rgba(236,28,36,.2)]" : "text-ink-2 hover:bg-well"
                )}
              >
                {dot && <span aria-hidden="true" className={cx("w-2 h-2 rounded-full", on && "ring-2 ring-white")} style={{ background: dot }} />}
                {label}
                <span className={cx("text-[12px]", on ? "text-white/80" : "text-faint")}>{kindCount[k]}</span>
              </button>
            );
          })}
        </div>
        <div aria-hidden="true" className="h-px bg-line-soft mx-2 my-1.5" />
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative flex items-center max-md:flex-1 max-md:min-w-0">
            <span className="sr-only">{t("common.search")}</span>
            <span aria-hidden="true" className="absolute left-3.5 text-faint pointer-events-none">
              <Icon name="search" size={16} />
            </span>
            <input
              className="field !min-h-9 !h-9 !w-full md:!w-[220px] !rounded-full !pl-10 !pr-4 !bg-well !border-transparent"
              type="search"
              placeholder={t("common.search")}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
          <label className="flex items-center max-md:w-[52%]">
            <span className="sr-only">{t("task.assigneeFilter")}</span>
            <select
              className="field !min-h-9 !h-9 !py-0 !w-full md:!w-auto md:min-w-[160px] !rounded-full !pl-3 md:!pl-4 !bg-well !border-transparent text-[13px]"
              value={who}
              onChange={(e) => setWho(e.target.value)}
            >
              <option value="all">{`${t("task.assigneeFilter")}：${t("common.all")}`}</option>
              <option value="mine">{t("common.mine")}</option>
              {isAdmin &&
                active.map((m) => (
                  <option key={m.email} value={m.email}>
                    {m.name}
                  </option>
                ))}
            </select>
          </label>
        </div>
        {only && (
          <button
            type="button"
            onClick={() => setOnly("")}
            className="self-start mt-1.5 min-h-9 pl-3.5 pr-2.5 rounded-full bg-accent-soft text-accent-dark text-[13px] font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            {t(`task.only.${only}`)}
            <Icon name="x" size={14} />
            <span className="sr-only">{t("task.only.clear")}</span>
          </button>
        )}
      </section>

      {isAdmin && (
        <section aria-labelledby="load" className="bg-card rounded-[24px] px-5 py-4 flex flex-wrap items-center gap-x-7 gap-y-3">
          <h2 id="load" className="m-0 text-[14px] font-bold max-md:w-full">
            <span className="md:hidden">
              <button
                type="button"
                aria-expanded={loadOpen}
                onClick={() => setLoadOpen((o) => !o)}
                className="w-full min-h-11 -my-2 flex items-center gap-2 text-left cursor-pointer"
              >
                {t("task.workload")}
                {!loadOpen && (
                  <span className="text-[12px] font-normal text-muted">
                    {t("task.workloadSummary", { n: active.length, heavy: active.filter((m) => (load[m.email] || 0) >= 7).length })}
                  </span>
                )}
                <span className={cx("ml-auto text-muted transition-transform", loadOpen && "rotate-180")}>
                  <Icon name="chevron" size={16} />
                </span>
              </button>
            </span>
            <span className="max-md:hidden">{t("task.workload")}</span>
          </h2>
          {active.map((m) => {
            const n = load[m.email] || 0;
            const heavy = n >= 7;
            return (
              <div key={m.email} className={cx("flex items-center gap-2.5 max-md:w-full", !loadOpen && "max-md:hidden")}>
                <Avatar name={m.name} email={m.email} />
                <div className="flex flex-col gap-1 w-[120px] max-md:flex-1">
                  <div className="flex justify-between text-[12px]">
                    <span className="truncate">{m.name}</span>
                    <span className="font-semibold" style={{ fontFamily: "var(--font-display)", color: heavy ? "#8A5A00" : undefined }}>
                      {n}
                    </span>
                  </div>
                  <ProgressBar pct={(n / 8) * 100} color={heavy ? "#C98A12" : "#18191B"} />
                </div>
              </div>
            );
          })}
          <span className={cx("text-[12px] text-faint ml-auto", !loadOpen && "max-md:hidden")}>{t("task.workloadHint")}</span>
        </section>
      )}

      {/* 手机：用标签切换状态，一次只看一栏；拖动卡片到标签上即可更改状态 */}
      <div role="tablist" aria-label={t("proj.status")} className="md:hidden grid grid-cols-5 gap-1 p-1 bg-card rounded-[18px]">
        {COLUMNS.map((col) => {
          const n = filtered.filter((x) => x.status === col).length;
          const on = mobileCol === col;
          return (
            <button
              key={col}
              type="button"
              role="tab"
              data-drop={col}
              aria-selected={on}
              onClick={() => setMobileCol(col)}
              className={cx(
                "min-w-0 min-h-[52px] px-0.5 rounded-[14px] text-[12px] font-medium flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-shadow",
                on ? "bg-brand text-white" : "text-ink-2",
                hot(col) && "ring-2 ring-accent ring-offset-2 ring-offset-paper"
              )}
            >
              <span className="flex items-center gap-1 text-[15px] font-bold leading-tight">
                <span aria-hidden="true" className={cx("w-1.5 h-1.5 rounded-full", on && "ring-1 ring-white")} style={{ background: TASK_STATUS_COLORS[col][2] }} />
                <span data-count className="inline-block">{n}</span>
              </span>
              <span className="max-w-full text-center leading-tight">{t(col === "done" ? "status.taskDone" : `status.${col}`)}</span>
            </button>
          );
        })}
      </div>

      <div className="md:overflow-x-auto pb-2">
        <div className="flex flex-col md:grid gap-3 md:min-w-[1048px] md:[grid-template-columns:repeat(5,minmax(200px,1fr))]">
          {COLUMNS.map((col) => {
            let list = filtered.filter((x) => x.status === col).sort((a, b) => a.due.localeCompare(b.due));
            const total = list.length;
            if (col === "done") {
              list = list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
              if (!showAllDone) list = list.slice(0, 10);
            }
            return (
              <section
                key={col}
                data-drop={col}
                className={cx(
                  "bg-[#E9E6E1] rounded-[20px] p-3 flex-col gap-2.5 md:min-h-[240px] transition-shadow",
                  col === mobileCol ? "flex" : "hidden md:flex",
                  hot(col) && "ring-2 ring-accent ring-offset-2 ring-offset-paper"
                )}
              >
                <div className="flex items-center justify-between px-1.5 py-1">
                  <h2 className="m-0 text-[14px] font-bold flex items-center gap-2">
                    <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full" style={{ background: TASK_STATUS_COLORS[col][2] }} />
                    {t(col === "done" ? "status.taskDone" : `status.${col}`)}
                  </h2>
                  <span data-count className="text-[13px] font-semibold text-[#4A4C51]" style={{ fontFamily: "var(--font-display)" }}>
                    {total}
                  </span>
                </div>
                {list.length === 0 && <p className="md:hidden m-0 py-6 text-center text-[13px] text-muted">{t("common.none")}</p>}
                {list.map((x) => (
                  <TaskCard
                    key={x.id}
                    task={x}
                    onOpen={() => setForm({ task: x })}
                    bind={{ onPointerDown: bind(x), onClickCapture: swallowAfterDrag }}
                    dim={view?.item.id === x.id}
                  />
                ))}
                {col === "done" && total > 10 && (
                  <Button size="sm" variant="ghost" onClick={() => setShowAllDone((v) => !v)}>
                    {showAllDone ? "−" : t("common.viewAll")}
                  </Button>
                )}
                {isAdmin && col !== "revise" && <QuickAdd status={col} />}
              </section>
            );
          })}
        </div>
      </div>

      {/* 拖动时跟随手指的卡片 */}
      {view && (
        <div
          aria-hidden="true"
          className="fixed z-[60] pointer-events-none"
          style={{
            left: view.x - view.offX,
            top: view.y - view.offY,
            width: view.w,
            transform: "rotate(2deg)",
            opacity: view.over && !view.allowed ? 0.55 : 0.97,
          }}
        >
          <TaskCard task={view.item} onOpen={() => {}} ghost />
        </div>
      )}

      {form && <TaskForm open task={form.task} routine={form.routine} onClose={closeForm} />}
    </>
  );
}

export default function TasksPage() {
  return (
    <Suspense>
      <TasksInner />
    </Suspense>
  );
}
