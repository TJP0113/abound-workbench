"use client";

import { useEffect, useState } from "react";
import { useAuth } from "./AuthProvider";
import { useFeedback } from "./Feedback";
import { useData } from "./DataProvider";
import { Avatar, Button, DueLabel, cx } from "./ui";
import { useActions } from "@/lib/actions";
import { addDays, todayStr } from "@/lib/dates";
import type { Task, TaskComment } from "@/lib/types";

const uid = () => Math.random().toString(36).slice(2, 10);

/** 任务评论：列表 + 输入框（管理员与项目成员可写） */
export function CommentThread({ task, onDraft }: { task: Task; onDraft?: (has: boolean) => void }) {
  const { t, lang, isAdmin, member } = useAuth();
  const { toast } = useFeedback();
  const { updateTask } = useActions();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  // 告诉外层弹窗有没有还没发送的评论
  const has = !!text.trim();
  useEffect(() => {
    onDraft?.(has);
    return () => onDraft?.(false);
  }, [has, onDraft]);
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
      toast(t("err.permission"));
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

/** 点击负责人头像后，在同一个右侧面板里显示：该成员的工作量、未完成任务，以及本任务的评论 */
export function TaskPersonView({ email, task, onDraft }: { email: string; task?: Task; onDraft?: (has: boolean) => void }) {
  const { t } = useAuth();
  const { members, tasks } = useData();
  const person = members.find((m) => m.email === email);
  const name = person?.name ?? email;
  const today = todayStr();
  const open = tasks.filter((x) => x.status !== "done" && x.assigneeEmails.includes(email));
  const thisWeek = open.filter((x) => x.due <= addDays(today, 6)).length;
  const mine = [...open].sort((a, b) => a.due.localeCompare(b.due)).slice(0, 8);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <Avatar email={email} name={name} size={44} />
        <div className="flex-1 min-w-0">
          <div className="font-semibold truncate">{name}</div>
          <div className="text-[12px] text-muted truncate">{email}</div>
        </div>
      </div>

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
          <CommentThread task={task} onDraft={onDraft} />
        </section>
      )}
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
