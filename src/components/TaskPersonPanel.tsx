"use client";

import { useState } from "react";
import { useAuth } from "./AuthProvider";
import { useData } from "./DataProvider";
import { Avatar, Button, DueLabel, Icon, cx } from "./ui";
import { useActions } from "@/lib/actions";
import { addDays, todayStr } from "@/lib/dates";
import type { Task, TaskComment } from "@/lib/types";

const uid = () => Math.random().toString(36).slice(2, 10);

/** 任务评论：列表 + 输入框（管理员与项目成员可写） */
export function CommentThread({ task }: { task: Task }) {
  const { t, lang, isAdmin, member } = useAuth();
  const { updateTask } = useActions();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const canComment = isAdmin || (!!member && task.memberEmails.includes(member.email));
  const list = task.comments ?? [];

  const send = async () => {
    const body = text.trim();
    if (!body || !member || busy) return;
    setBusy(true);
    try {
      const c: TaskComment = { id: uid(), email: member.email, name: member.name, text: body, at: Date.now() };
      await updateTask(task.id, { comments: [...list, c] }, task);
      setText("");
    } catch (e) {
      console.error(e);
      alert(t("err.permission"));
    } finally {
      setBusy(false);
    }
  };

  const fmt = (at: number) =>
    new Date(at).toLocaleString(lang === "zh" ? "zh-CN" : "en-US", { timeZone: "Asia/Kuala_Lumpur", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });

  return (
    <div className="flex flex-col gap-3">
      {list.length === 0 && <p className="m-0 text-[13px] text-muted">{t("task.noComments")}</p>}
      {list.map((c) => (
        <div key={c.id} className="flex gap-2.5">
          <Avatar email={c.email} name={c.name} size={28} />
          <div className="flex-1 min-w-0 bg-well rounded-[14px] px-3 py-2">
            <div className="flex justify-between gap-2 text-[12px]">
              <span className="font-semibold truncate">{c.name}</span>
              <span className="text-faint shrink-0">{fmt(c.at)}</span>
            </div>
            <p className="m-0 mt-1 text-[13px] leading-relaxed whitespace-pre-wrap break-words">{c.text}</p>
          </div>
        </div>
      ))}
      {canComment && (
        <div className="flex flex-col gap-2 pt-1">
          <textarea
            className="field min-h-[72px]"
            placeholder={t("task.commentPh")}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send();
            }}
          />
          <div className="flex justify-end">
            <Button size="sm" variant="primary" disabled={!text.trim() || busy} onClick={send}>
              {t("task.commentSend")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/** 点击负责人头像后，从右侧滑出：该成员的工作量、未完成任务，以及本任务的评论 */
export function TaskPersonPanel({ email, task, onClose }: { email: string; task?: Task; onClose: () => void }) {
  const { t } = useAuth();
  const { members, tasks } = useData();
  const person = members.find((m) => m.email === email);
  const name = person?.name ?? email;
  const today = todayStr();
  const open = tasks.filter((x) => x.status !== "done" && x.assigneeEmails.includes(email));
  const thisWeek = open.filter((x) => x.due <= addDays(today, 6)).length;
  const mine = [...open].sort((a, b) => a.due.localeCompare(b.due)).slice(0, 8);

  return (
    <div className="fixed inset-0 z-[70] flex justify-end" role="dialog" aria-label={name}>
      <button type="button" aria-label={t("common.close")} onClick={onClose} className="absolute inset-0 bg-black/20 cursor-default" />
      <aside className="relative h-full w-full max-w-[380px] bg-white shadow-[-24px_0_48px_rgba(0,0,0,.14)] flex flex-col">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-line-soft">
          <Avatar email={email} name={name} size={40} />
          <div className="flex-1 min-w-0">
            <div className="font-semibold truncate">{name}</div>
            <div className="text-[12px] text-muted truncate">{email}</div>
          </div>
          <button type="button" onClick={onClose} aria-label={t("common.close")} className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-black/5 cursor-pointer">
            <Icon name="x" size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-2.5">
            <Stat label={t("task.personWeek")} value={thisWeek} />
            <Stat label={t("task.personOpen")} value={open.length} />
          </div>

          <section className="flex flex-col gap-2">
            <h3 className="m-0 text-[13px] font-bold">{t("task.personTasks")}</h3>
            {mine.length === 0 && <p className="m-0 text-[13px] text-muted">{t("common.none")}</p>}
            {mine.map((x) => (
              <div key={x.id} className={cx("flex items-center justify-between gap-3 rounded-[12px] border border-line-soft px-3 py-2.5", x.id === task?.id && "bg-accent-soft border-transparent")}>
                <span className="text-[13px] truncate">{x.title}</span>
                <DueLabel date={x.due} done={false} className="text-[12px] shrink-0" />
              </div>
            ))}
          </section>

          {task && (
            <section className="flex flex-col gap-2">
              <h3 className="m-0 text-[13px] font-bold">{t("task.comments")}</h3>
              <CommentThread task={task} />
            </section>
          )}
        </div>
      </aside>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-[16px] bg-well px-4 py-3">
      <div className="text-[12px] text-muted">{label}</div>
      <div className="text-[22px] font-semibold mt-0.5" style={{ fontFamily: "var(--font-display)" }}>
        {value}
      </div>
    </div>
  );
}
