"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "./AuthProvider";
import { EventForm } from "./EventForm";
import { ProjectForm } from "./ProjectForm";
import { TaskForm } from "./TaskForm";
import { Icon, cx } from "./ui";

type Kind = "task" | "project" | "event";

/** 手机右下角「＋」：任何页面都能新建任务、项目、活动（员工只能新建活动） */
export function QuickCreate() {
  const { t, isAdmin } = useAuth();
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  const [form, setForm] = useState<Kind | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const projectId = path.match(/^\/projects\/([^/]+)/)?.[1]; // 在项目页里新建任务：预选这个项目

  const kinds: { kind: Kind; label: string; icon: string }[] = [
    ...(isAdmin
      ? [
          { kind: "project" as const, label: t("proj.new"), icon: "folder" },
          { kind: "event" as const, label: t("cal.new"), icon: "calendar" },
          { kind: "task" as const, label: t("task.new"), icon: "check" },
        ]
      : [{ kind: "event" as const, label: t("cal.new"), icon: "calendar" }]),
  ];

  useEffect(() => {
    if (!menu) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    const out = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setMenu(false);
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", out);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", out);
    };
  }, [menu]);

  const close = () => setForm(null);

  return (
    <>
      {menu && <div aria-hidden="true" className="md:hidden fixed inset-0 z-20 bg-black/25 animate-fade-in" />}
      <div ref={box} className="md:hidden fixed right-4 bottom-[calc(env(safe-area-inset-bottom)+76px)] z-20 flex flex-col items-end gap-2.5">
        {menu && (
          <div role="menu" aria-label={t("quick.new")} className="flex flex-col items-end gap-2.5">
            {kinds.map((k, i) => (
              <button
                key={k.kind}
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenu(false);
                  setForm(k.kind);
                }}
                className="min-h-12 pl-4 pr-5 rounded-full bg-white text-ink text-[15px] font-semibold flex items-center gap-2.5 shadow-[0_8px_24px_rgba(0,0,0,.16)] cursor-pointer animate-rise-in"
                style={{ animationDelay: `${(kinds.length - 1 - i) * 30}ms` }}
              >
                <span className="text-accent">
                  <Icon name={k.icon} size={18} />
                </span>
                {k.label}
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          aria-label={kinds.length > 1 ? t("quick.new") : kinds[0].label}
          aria-haspopup={kinds.length > 1 ? "menu" : undefined}
          aria-expanded={kinds.length > 1 ? menu : undefined}
          onClick={() => (kinds.length > 1 ? setMenu((m) => !m) : setForm(kinds[0].kind))}
          className="w-14 h-14 rounded-full bg-brand text-white shadow-brand flex items-center justify-center cursor-pointer"
        >
          <span className={cx("transition-transform duration-200", menu && "rotate-45")}>
            <Icon name="plus" size={24} />
          </span>
        </button>
      </div>
      {form === "task" && <TaskForm open projectId={projectId} onClose={close} />}
      {form === "project" && <ProjectForm open onClose={close} />}
      {form === "event" && <EventForm open onClose={close} />}
    </>
  );
}
