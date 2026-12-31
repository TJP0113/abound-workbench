"use client";

import { useRef, useState } from "react";
import { useAuth } from "./AuthProvider";
import { Button, DueLabel, Icon, cx } from "./ui";
import { addDays, formatDate, todayStr, weekStart, weekdayShort } from "@/lib/dates";
import { useTaskMoves } from "@/lib/useTaskMoves";
import type { Task } from "@/lib/types";

const MENU_W = 264;

/** 截止日：管理员点一下可直接改期（明天 / 下周一 / 一周后 / 选日期），不用打开表单 */
export function DueQuick({ task, className, tight }: { task: Task; className?: string; tight?: boolean /* 窄卡片：电脑版不显示小箭头 */ }) {
  const { t, lang, isAdmin } = useAuth();
  const { reschedule } = useTaskMoves();
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const date = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const done = task.status === "done";
  if (!isAdmin || done) return <DueLabel date={task.due} done={done} className={className} />;

  const today = todayStr();
  const options = [
    { label: t("common.today"), date: today },
    { label: t("common.tomorrow"), date: addDays(today, 1) },
    { label: t("due.nextMonday"), date: addDays(weekStart(today), 7) },
    { label: t("due.plusWeek"), date: addDays(task.due > today ? task.due : today, 7) },
  ].filter((o, i, all) => all.findIndex((x) => x.date === o.date) === i);

  const show = () => {
    const m = menu.current;
    const b = btn.current?.getBoundingClientRect();
    if (!m || !b) return;
    m.showPopover();
    const h = m.offsetHeight;
    m.style.left = `${Math.max(12, Math.min(b.right - MENU_W, window.innerWidth - MENU_W - 12))}px`;
    m.style.top = `${b.bottom + 6 + h > window.innerHeight - 12 ? Math.max(12, b.top - h - 6) : b.bottom + 6}px`;
    m.querySelector<HTMLElement>("button")?.focus();
  };
  const pick = (date: string) => {
    menu.current?.hidePopover();
    reschedule(task, date);
  };

  return (
    <span data-no-drag className="inline-flex flex-none">
      <button
        ref={btn}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        title={t("due.change")}
        onClick={() => (open ? menu.current?.hidePopover() : show())}
        className="relative inline-flex items-center gap-0.5 min-h-9 -my-2 px-2 -mr-2 rounded-full hover:bg-well cursor-pointer"
      >
        <span className="sr-only">{t("due.change")}</span>
        <DueLabel date={task.due} className={className} />
        <span aria-hidden="true" className={cx("text-faint", tight && "md:hidden")}>
          <Icon name="chevron" size={13} />
        </span>
      </button>
      <div
        ref={menu}
        popover="auto"
        role="dialog"
        aria-label={t("due.change")}
        onToggle={(e) => setOpen(e.newState === "open")}
        className="fixed inset-auto m-0 p-1.5 border-0 rounded-[18px] bg-white text-ink shadow-[0_16px_40px_rgba(0,0,0,.18)] open:animate-pop-in"
        style={{ width: MENU_W }}
      >
        {options.map((o) => (
          <button
            key={o.date}
            type="button"
            onClick={() => pick(o.date)}
            className={cx("w-full min-h-11 px-3 rounded-[12px] flex items-center justify-between gap-3 text-[14px] text-left hover:bg-well cursor-pointer", o.date === task.due && "font-semibold text-accent-dark")}
          >
            {o.label}
            <span className="text-[12px] text-muted font-normal">
              {formatDate(o.date, lang)} {weekdayShort(o.date, lang)}
            </span>
          </button>
        ))}
        <label className="flex flex-col gap-1 px-3 pt-2 pb-2 mt-1 border-t border-line-soft text-[12px] text-muted">
          {t("due.pick")}
          <span className="flex gap-1.5">
            <input ref={date} type="date" className="field !min-w-0 !px-2.5" defaultValue={task.due} key={task.due} />
            <Button size="sm" variant="dark" className="!min-h-[42px]" onClick={() => date.current?.value && pick(date.current.value)}>
              {t("common.confirm")}
            </Button>
          </span>
        </label>
      </div>
    </span>
  );
}
