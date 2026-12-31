"use client";

import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { SERVICE_COLORS } from "@/lib/services";
import type { ServiceType } from "@/lib/types";
import { dueTone, daysBetween, formatDate, todayStr } from "@/lib/dates";
import { closeEntry, openEntry } from "@/lib/modalHistory";
import { animateDialogExit } from "@/lib/motion";
import { useAuth } from "./AuthProvider";
import { useFeedback } from "./Feedback";

export function cx(...c: (string | false | null | undefined)[]): string {
  return c.filter(Boolean).join(" ");
}

type BtnVariant = "primary" | "secondary" | "ghost" | "danger" | "dark";

export function Button({
  variant = "secondary",
  size = "md",
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: "sm" | "md" }) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-[filter,background-color] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap";
  const sizes = { sm: "min-h-[36px] px-3.5 text-[12.5px]", md: "min-h-[44px] px-5 text-[14px]" };
  const variants: Record<BtnVariant, string> = {
    primary: "bg-brand text-white shadow-[0_6px_14px_rgba(236,28,36,.22)] hover:brightness-95",
    dark: "bg-[#2A2724] text-white hover:bg-black",
    secondary: "bg-white text-ink border border-line hover:bg-well",
    ghost: "bg-transparent text-ink-2 hover:bg-black/5",
    danger: "bg-white text-danger border border-line hover:bg-danger-soft",
  };
  return <button type="button" className={cx(base, sizes[size], variants[variant], className)} {...rest} />;
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("bg-card rounded-[24px] p-5", className)}>{children}</div>;
}

export function ServiceTag({ type, variant, label }: { type: ServiceType; variant?: string; label?: string }) {
  const { t } = useAuth();
  const [bg, fg] = SERVICE_COLORS[type];
  return (
    <span
      className="inline-flex items-center h-[24px] px-2.5 rounded-full text-[12px] font-semibold whitespace-nowrap"
      style={{ background: bg, color: fg }}
    >
      {t(`svc.${type}`)}
      {type === "uniform" && variant ? ` · ${t(`variant.${variant}`)}` : ""}
      {type === "other" && label ? ` · ${label}` : ""}
    </span>
  );
}

export function Pill({ children, bg, fg, round }: { children: ReactNode; bg: string; fg: string; round?: boolean }) {
  return (
    <span
      className={cx(
        "inline-flex items-center justify-center h-6 px-2.5 text-[12px] font-medium whitespace-nowrap",
        round ? "rounded-full" : "rounded-md"
      )}
      style={{ background: bg, color: fg }}
    >
      {children}
    </span>
  );
}

export const PROJECT_STATUS_COLORS: Record<string, [string, string]> = {
  active: ["#E9ECFB", "#2D45C8"],
  waiting: ["#FBF1DC", "#8A5A00"],
  paused: ["#EDEDEA", "#4A4C51"],
  done: ["#E3F2E8", "#23683F"],
  cancelled: ["#EDEDEA", "#5F6166"],
};

/** 项目状态小圆点颜色 */
export const PROJECT_STATUS_DOT: Record<string, string> = {
  active: "#2D45C8",
  waiting: "#C77700",
  paused: "#8A857E",
  done: "#2F7D4F",
  cancelled: "#8A857E",
};

export const TASK_STATUS_COLORS: Record<string, [string, string, string]> = {
  todo: ["#EDEDEA", "#4A4C51", "#9A9CA3"],
  doing: ["#E9ECFB", "#2D45C8", "#2D45C8"],
  review: ["#FBF1DC", "#8A5A00", "#C98A12"],
  revise: ["#FCE8E8", "#A82828", "#C42B2B"],
  done: ["#E3F2E8", "#23683F", "#2F7D4F"],
};

export const PRIORITY_COLORS: Record<string, string> = { high: "#A82828", medium: "#8A5A00", low: "#5F6166" };

/** 进度条：默认用 Logo 红渐变；传 color 则用单色 */
export function ProgressBar({ pct, color }: { pct: number; color?: string }) {
  const w = Math.max(0, Math.min(100, pct));
  return (
    <div className="h-1.5 rounded-full bg-[#EFECE8] overflow-hidden" role="progressbar" aria-valuenow={Math.round(w)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cx("h-full rounded-full transition-[width] duration-500 ease-out", !color && "bg-brand")} style={{ width: `${w > 0 ? Math.max(w, 2) : 0}%`, background: color }} />
    </div>
  );
}

/** 状态标签：白底细框 + 彩色小圆点 */
export function StatusDot({ children, dot }: { children: ReactNode; dot: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full border border-[#ECE9E4] bg-white text-[12px] font-medium whitespace-nowrap text-ink">
      <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full" style={{ background: dot }} />
      {children}
    </span>
  );
}

const AVATAR_COLORS = ["#8A4310", "#2D45C8", "#1F6B5C", "#5B3A9E", "#8E2A63", "#3F4146"];

export function Avatar({ name, email, size = 28 }: { name: string; email: string; size?: number }) {
  let h = 0;
  for (const ch of email) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const initials = name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span
      aria-hidden="true"
      className="inline-flex items-center justify-center rounded-full text-white font-semibold flex-none"
      style={{ width: size, height: size, background: AVATAR_COLORS[h % AVATAR_COLORS.length], fontSize: size * 0.38, fontFamily: "var(--font-display)" }}
    >
      {initials || "?"}
    </span>
  );
}

/** 截止日显示：今天 / 明天 / 逾期 N 天 / 日期，并按规则上色 */
export function DueLabel({ date, done, className }: { date?: string; done?: boolean; className?: string }) {
  const { t, lang } = useAuth();
  if (!date) return <span className={className}>—</span>;
  const today = todayStr();
  const left = daysBetween(today, date);
  const tone = done ? "none" : dueTone(date, today);
  let label = formatDate(date, lang);
  if (!done) {
    if (left < 0) label = t("common.overdueDays", { n: -left });
    else if (left === 0) label = t("common.today");
    else if (left === 1) label = `${label} · ${t("common.tomorrow")}`;
    else if (left <= 7) label = `${label} · ${t("common.daysLeft", { n: left })}`;
  }
  const color = tone === "red" ? "#A82828" : tone === "amber" ? "#8A5A00" : undefined;
  return (
    <span className={cx("whitespace-nowrap", tone !== "none" && "font-bold", className)} style={color ? { color } : undefined}>
      {label}
    </span>
  );
}

const ModalCloseCtx = createContext<() => void>(() => {});

/** 弹窗里的「取消」按钮：有未保存的内容时会先询问 */
export function ModalCancel({ label }: { label?: string }) {
  const { t } = useAuth();
  const close = useContext(ModalCloseCtx);
  return <Button onClick={close}>{label ?? t("common.cancel")}</Button>;
}

/** 表单内容与打开时是否不同（给 Modal 的 dirty 用） */
export function useDirty(value: unknown): boolean {
  const now = JSON.stringify(value);
  const [initial] = useState(now);
  return now !== initial;
}

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  wide,
  side,
  dirty = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  side?: boolean; // 从右侧滑出的面板
  dirty?: boolean; // 有未保存的内容：关闭前先询问
}) {
  const { t } = useAuth();
  const { confirm } = useFeedback();
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const asking = useRef(false);
  const drag = useRef<{ y: number; dy: number } | null>(null);
  const live = useRef({ onClose, dirty });
  useLayoutEffect(() => {
    live.current = { onClose, dirty };
  });

  /** 所有关闭方式（×、取消、Esc、点外面、返回键、往下拉）都走这里 */
  const requestClose = useCallback(async () => {
    if (asking.current) return;
    if (live.current.dirty) {
      asking.current = true;
      const ok = await confirm({
        title: t("dirty.title"),
        message: t("dirty.body"),
        confirmLabel: t("dirty.discard"),
        cancelLabel: t("dirty.keep"),
        danger: true,
      });
      asking.current = false;
      if (!ok) return;
    }
    live.current.onClose();
  }, [confirm, t]);
  const closeRef = useRef(requestClose);
  useLayoutEffect(() => {
    closeRef.current = requestClose;
  });

  // 打开 / 关闭；离开时播放关闭动画，并把返回键那一格收回
  useLayoutEffect(() => {
    const d = ref.current;
    if (!d || !open) return;
    if (!d.open) d.showModal();
    // showModal 会把光标放在第一个按钮（×）；有指定输入框时改放那里
    d.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    openEntry(id, () => {
      closeRef.current();
      return !live.current.dirty;
    });
    return () => {
      closeEntry(id);
      animateDialogExit(d, !!side);
      if (d.open) d.close();
    };
  }, [open, id, side]);

  // 有未保存的内容时，关闭分页或刷新也先提醒
  useEffect(() => {
    if (!open || !dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [open, dirty]);

  // 手机：按住标题往下拉可关闭
  const endDrag = () => {
    const d = ref.current;
    const s = drag.current;
    drag.current = null;
    if (!d || !s || s.dy <= 0) return;
    const back = () => {
      d.style.transition = "transform .2s ease-out";
      d.style.transform = "";
      setTimeout(() => (d.style.transition = ""), 220);
    };
    if (s.dy < 90) return back();
    if (live.current.dirty) back();
    requestClose();
  };

  return (
    <dialog
      ref={ref}
      aria-label={title}
      data-no-drag
      onKeyDown={(e) => {
        // 输入法选字时的 Esc 不关闭弹窗
        if (e.key !== "Escape" || e.nativeEvent.isComposing) return;
        e.preventDefault();
        requestClose();
      }}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return; // 例如取消选择文件
        e.preventDefault();
        requestClose();
      }}
      onClose={(e) => {
        // 浏览器强制关闭（例如连按返回）：有未保存内容就重新打开再询问
        if (e.target !== e.currentTarget || !open || !ref.current?.isConnected || ref.current.open) return;
        if (live.current.dirty) ref.current.showModal();
        requestClose();
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
      className={cx(
        side
          ? "m-0 ml-auto mr-0 inset-y-0 right-0 left-auto h-dvh max-h-none w-full max-w-[560px] p-0 rounded-none md:rounded-l-[24px] border-0 shadow-[-24px_0_48px_rgba(0,0,0,.14)] bg-white text-ink backdrop:bg-black/25 max-md:max-w-none max-md:animate-sheet-in md:animate-drawer-in"
          : "p-0 border-0 shadow-[0_24px_60px_rgba(0,0,0,.18)] bg-white text-ink backdrop:bg-black/40 max-md:m-0 max-md:mt-auto max-md:w-full max-md:max-w-none max-md:max-h-[92dvh] max-md:rounded-t-[24px] max-md:animate-sheet-in md:m-auto md:rounded-[24px] md:w-[calc(100%-32px)] md:max-h-[calc(100vh-48px)] md:animate-pop-in",
        !side && (wide ? "md:max-w-[860px]" : "md:max-w-[560px]")
      )}
    >
      {open && (
        <ModalCloseCtx.Provider value={requestClose}>
          <div className={cx("flex flex-col", side ? "h-full" : "max-h-[92dvh] md:max-h-[calc(100vh-48px)]")}>
            <div
              className={cx(
                "relative flex items-center justify-between gap-4 px-5 md:px-6 pb-3 max-md:touch-none max-md:select-none",
                side ? "pt-[max(20px,env(safe-area-inset-top))]" : "pt-5"
              )}
              onPointerDown={(e) => {
                if (e.pointerType === "mouse" || window.innerWidth >= 768 || (e.target as HTMLElement).closest("button")) return;
                drag.current = { y: e.clientY, dy: 0 };
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (!drag.current || !ref.current) return;
                drag.current.dy = Math.max(0, e.clientY - drag.current.y);
                ref.current.style.transform = `translateY(${drag.current.dy}px)`;
              }}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
            >
              <span aria-hidden="true" className="md:hidden absolute top-[max(8px,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 w-9 h-1 rounded-full bg-[#DAD6D0]" />
              <h2 className="m-0 text-[18px] font-bold min-w-0 break-words">{title}</h2>
              <button
                type="button"
                aria-label={t("common.close")}
                onClick={requestClose}
                className="w-11 h-11 -mr-2 flex-none rounded-full flex items-center justify-center text-muted hover:bg-black/5 cursor-pointer"
              >
                <Icon name="x" />
              </button>
            </div>
            <div className={cx("px-5 md:px-6 pb-4 overflow-y-auto overflow-x-hidden overscroll-contain flex flex-col gap-4", side && "flex-1 min-h-0", !footer && "max-md:pb-[max(16px,env(safe-area-inset-bottom))]")}>
              {children}
            </div>
            {footer && (
              <div className="px-5 md:px-6 pt-4 pb-4 max-md:pb-[max(16px,env(safe-area-inset-bottom))] border-t border-line-soft flex flex-wrap justify-end gap-2">{footer}</div>
            )}
          </div>
        </ModalCloseCtx.Provider>
      )}
    </dialog>
  );
}

export function Field({ label, children, hint, required }: { label: string; children: ReactNode; hint?: string; required?: boolean }) {
  return (
    <label className="flex flex-col gap-1.5 text-[13px]">
      <span className="font-medium text-ink-2">
        {label}
        {required && <span className="text-danger"> *</span>}
      </span>
      {children}
      {hint && <span className="text-[12px] text-faint">{hint}</span>}
    </label>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="text-[13px] text-faint py-6 text-center">{children}</div>;
}

const ICONS: Record<string, ReactNode> = {
  dashboard: (
    <>
      <rect x="3" y="3" width="7" height="9" rx="1.5" />
      <rect x="14" y="3" width="7" height="5" rx="1.5" />
      <rect x="14" y="12" width="7" height="9" rx="1.5" />
      <rect x="3" y="16" width="7" height="5" rx="1.5" />
    </>
  ),
  folder: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />,
  check: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <path d="M8 12l3 3 5-6" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  team: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5" />
      <path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.8.8 3 2.6 3.5 5.2" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" />
    </>
  ),
  bell: (
    <>
      <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  search: <path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4" />,
  left: <path d="M15 6l-6 6 6 6" />,
  right: <path d="M9 6l6 6-6 6" />,
  logout: (
    <>
      <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" />
      <path d="M10 17l-5-5 5-5M5 12h11" />
    </>
  ),
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />,
  sync: <path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  share: <path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />,
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V6a2 2 0 0 1 2-2h9" />
    </>
  ),
  download: <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />,
  alert: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v5.5M12 16.5v.01" />
    </>
  ),
  chevron: <path d="M6 9l6 6 6-6" />,
};

export function Icon({ name, size = 18 }: { name: keyof typeof ICONS | string; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {ICONS[name]}
    </svg>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 p-[3px] rounded-full bg-[#E9E6E1]">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cx(
            "min-h-[40px] md:min-h-[34px] px-3 md:px-4 rounded-full text-[13px] cursor-pointer",
            o.value === value ? "bg-white text-ink font-semibold shadow-[0_1px_3px_rgba(0,0,0,.1)]" : "text-[#57524C]"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function PageHeader({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 md:gap-4">
      <div className="flex flex-col gap-1 md:gap-1.5 min-w-0">
        <h1 className="m-0 text-[22px] md:text-[26px] font-bold tracking-tight">{title}</h1>
        {sub && <p className="m-0 text-[13px] text-muted">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 md:gap-2.5">{actions}</div>}
    </header>
  );
}
