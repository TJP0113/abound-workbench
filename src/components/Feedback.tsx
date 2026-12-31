"use client";

/**
 * 网站内的确认框与提示条，取代浏览器原生的 confirm() / alert()。
 * - confirm()：返回 Promise<boolean>，用 <dialog> 显示，可叠在其他弹窗（Modal）之上。
 * - toast()：底部小提示条，几秒后自动消失；放在 popover 里，确保显示在弹窗之上。
 */

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "./AuthProvider";
import { Button, Icon, cx } from "./ui";
import { UNDO_MS } from "@/lib/defer";

type Tone = "error" | "success" | "info";

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

interface Feedback {
  confirm: (opts: ConfirmOptions) => Promise<boolean>;
  toast: (message: string, tone?: Tone, action?: ToastAction) => void;
}

/** 提示条上的按钮（例：撤销） */
export interface ToastAction {
  label: string;
  onClick: () => void;
  duration?: number;
}

const Ctx = createContext<Feedback | null>(null);

interface ToastItem {
  id: number;
  message: string;
  tone: Tone;
  action?: ToastAction;
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const { t } = useAuth();
  const [pending, setPending] = useState<(ConfirmOptions & { resolve: (ok: boolean) => void }) | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const toastLayer = useRef<HTMLDivElement>(null);
  const seq = useRef(0);

  const confirm = useCallback(
    (opts: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        setPending({ ...opts, resolve });
      }),
    []
  );

  const toast = useCallback((message: string, tone: Tone = "error", action?: ToastAction) => {
    const id = ++seq.current;
    setToasts((list) => [...list.slice(-2), { id, message, tone, action }]);
    window.setTimeout(() => setToasts((list) => list.filter((x) => x.id !== id)), action ? action.duration ?? UNDO_MS : tone === "error" ? 5000 : 3000);
  }, []);

  // 打开 / 关闭确认框
  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (pending && !d.open) d.showModal();
    if (!pending && d.open) d.close();
  }, [pending]);

  // 每次有新提示，重新打开 popover，让它排到最上层（在任何已打开的弹窗之上）
  useEffect(() => {
    const el = toastLayer.current;
    if (!el || typeof el.showPopover !== "function") return;
    try {
      if (el.matches(":popover-open")) el.hidePopover();
      if (toasts.length) el.showPopover();
    } catch {
      /* 旧浏览器不支持 popover：退回普通固定定位 */
    }
  }, [toasts]);

  const finish = (ok: boolean) => {
    pending?.resolve(ok);
    setPending(null);
  };

  return (
    <Ctx.Provider value={{ confirm, toast }}>
      {children}

      <dialog
        ref={dialogRef}
        aria-labelledby="confirm-title"
        onCancel={(e) => {
          e.preventDefault();
          finish(false);
        }}
        className="m-auto p-0 rounded-[24px] border-0 shadow-[0_24px_60px_rgba(0,0,0,.22)] bg-white text-ink backdrop:bg-black/40 w-[calc(100%-32px)] max-w-[420px] animate-pop-in"
      >
        {pending && (
          <div className="flex flex-col gap-5 p-6">
            <div className="flex gap-3.5">
              <span
                aria-hidden="true"
                className={cx(
                  "w-10 h-10 flex-none rounded-full flex items-center justify-center",
                  pending.danger ? "bg-danger-soft text-danger" : "bg-well text-ink"
                )}
              >
                <Icon name={pending.danger ? "trash" : "alert"} size={18} />
              </span>
              <div className="flex flex-col gap-1.5 min-w-0 pt-0.5">
                <h2 id="confirm-title" className="m-0 text-[17px] font-bold break-words">
                  {pending.title || t("common.confirmTitle")}
                </h2>
                <p className="m-0 text-[14px] leading-relaxed text-ink-2 whitespace-pre-line break-words">{pending.message}</p>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button autoFocus onClick={() => finish(false)}>
                {pending.cancelLabel || t("common.cancel")}
              </Button>
              <Button
                variant={pending.danger ? "primary" : "dark"}
                onClick={() => finish(true)}
              >
                {pending.confirmLabel || t("common.confirm")}
              </Button>
            </div>
          </div>
        )}
      </dialog>

      <div
        ref={toastLayer}
        popover="manual"
        role="status"
        aria-live="polite"
        className="toast-layer fixed inset-x-0 top-auto h-auto bottom-[calc(env(safe-area-inset-bottom)+142px)] md:bottom-6 m-0 mx-auto p-0 border-0 bg-transparent w-[min(440px,calc(100%-32px))] flex flex-col gap-2 overflow-visible"
      >
        {toasts.map((x) => (
          <div
            key={x.id}
            className="animate-toast-in flex items-start gap-2.5 px-4 py-3 rounded-[16px] bg-nav text-white text-[14px] leading-snug shadow-[0_12px_30px_rgba(0,0,0,.25)]"
          >
            <span
              aria-hidden="true"
              className={cx(
                "mt-1.5 w-2 h-2 rounded-full flex-none",
                x.tone === "error" ? "bg-[#FF6B5E]" : x.tone === "success" ? "bg-[#5BD08A]" : "bg-[#C9C4BD]"
              )}
            />
            <span className="flex-1 min-w-0 break-words">{x.message}</span>
            {x.action && (
              <button
                type="button"
                onClick={() => {
                  setToasts((list) => list.filter((y) => y.id !== x.id));
                  x.action!.onClick();
                }}
                className="-my-2.5 min-h-10 px-3 flex-none rounded-full font-semibold text-[#FF9A8A] hover:bg-white/10 cursor-pointer"
              >
                {x.action.label}
              </button>
            )}
            <button
              type="button"
              aria-label={t("common.close")}
              onClick={() => setToasts((list) => list.filter((y) => y.id !== x.id))}
              className="-my-1.5 -mr-2 w-8 h-8 flex-none rounded-full flex items-center justify-center text-[#C9C4BD] hover:text-white cursor-pointer"
            >
              <Icon name="x" size={15} />
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useFeedback(): Feedback {
  const c = useContext(Ctx);
  if (!c) throw new Error("useFeedback outside FeedbackProvider");
  return c;
}
