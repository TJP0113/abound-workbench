"use client";

import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";

/**
 * 看板拖动（鼠标与触屏通用）
 * - 鼠标：移动超过几像素即开始拖动
 * - 触屏：按住约 0.22 秒才开始拖动，否则照常上下滚动页面
 * 拖动时卡片跟随手指，经过的栏位（data-drop）高亮；放手时调用 onDrop。
 */

const HOLD_MS = 220;
const SLOP = 8;

export type DragView<T> = {
  item: T;
  x: number;
  y: number;
  w: number;
  offX: number;
  offY: number;
  over: string | null; // 手指下方的放置目标
  allowed: boolean;
};

type Press<T> = {
  item: T;
  pointerId: number;
  sx: number;
  sy: number;
  x: number;
  y: number;
  offX: number;
  offY: number;
  w: number;
  touch: boolean;
  active: boolean;
  over: string | null;
  allowed: boolean;
  timer?: number;
};

export function useBoardDrag<T>(canDrop: (item: T, target: string) => boolean, onDrop: (item: T, target: string) => void) {
  const [view, setView] = useState<DragView<T> | null>(null);
  const press = useRef<Press<T> | null>(null);
  const moved = useRef(false);
  const cb = useRef({ canDrop, onDrop });

  useEffect(() => {
    cb.current = { canDrop, onDrop };
  });

  useEffect(() => {
    const findTarget = (x: number, y: number) => {
      const el = document.elementFromPoint(x, y) as HTMLElement | null;
      return el?.closest<HTMLElement>("[data-drop]")?.dataset.drop ?? null;
    };

    const activate = () => {
      const p = press.current;
      if (!p || p.active) return;
      p.active = true;
      moved.current = true;
      setView({ item: p.item, x: p.x, y: p.y, w: p.w, offX: p.offX, offY: p.offY, over: null, allowed: false });
    };

    const onMove = (e: PointerEvent) => {
      const p = press.current;
      if (!p || e.pointerId !== p.pointerId) return;
      p.x = e.clientX;
      p.y = e.clientY;
      const dist = Math.hypot(p.x - p.sx, p.y - p.sy);
      if (!p.active) {
        if (p.touch) {
          // 触屏：还没长按就移动，视为滚动，取消拖动
          if (dist > SLOP) {
            window.clearTimeout(p.timer);
            press.current = null;
          }
          return;
        }
        if (dist < 5) return;
        activate();
      }
      const over = findTarget(p.x, p.y);
      p.over = over;
      p.allowed = !!over && cb.current.canDrop(p.item, over);
      setView((v) => (v ? { ...v, x: p.x, y: p.y, over, allowed: p.allowed } : v));
    };

    const finish = (e: PointerEvent, drop: boolean) => {
      const p = press.current;
      if (!p || e.pointerId !== p.pointerId) return;
      window.clearTimeout(p.timer);
      press.current = null;
      if (p.active) {
        if (drop && p.over && p.allowed) cb.current.onDrop(p.item, p.over);
        setView(null);
      }
    };

    // 触屏长按拖动时阻止页面滚动（需要非被动监听才能生效）
    const blockScroll = (e: TouchEvent) => {
      if (press.current?.active) e.preventDefault();
    };
    const blockMenu = (e: Event) => {
      if (press.current) e.preventDefault();
    };
    const up = (e: PointerEvent) => finish(e, true);
    const cancel = (e: PointerEvent) => finish(e, false);

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("touchmove", blockScroll, { passive: false });
    window.addEventListener("contextmenu", blockMenu);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("touchmove", blockScroll);
      window.removeEventListener("contextmenu", blockMenu);
    };
  }, []);

  /** 绑定到卡片上：onPointerDown={bind(item)}；拖动后的那次点击会被 onClickCapture 吞掉 */
  const bind = (item: T) => (e: ReactPointerEvent<HTMLElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if ((e.target as HTMLElement).closest("[data-no-drag],input,select,textarea")) return;
    moved.current = false;
    const r = e.currentTarget.getBoundingClientRect();
    const touch = e.pointerType !== "mouse";
    const p: Press<T> = {
      item,
      pointerId: e.pointerId,
      sx: e.clientX,
      sy: e.clientY,
      x: e.clientX,
      y: e.clientY,
      offX: e.clientX - r.left,
      offY: e.clientY - r.top,
      w: r.width,
      touch,
      active: false,
      over: null,
      allowed: false,
    };
    if (touch) {
      p.timer = window.setTimeout(() => {
        const cur = press.current;
        if (!cur || cur.pointerId !== p.pointerId || cur.active) return;
        cur.active = true;
        moved.current = true;
        setView({ item: cur.item, x: cur.x, y: cur.y, w: cur.w, offX: cur.offX, offY: cur.offY, over: null, allowed: false });
      }, HOLD_MS);
    }
    press.current = p;
  };

  /** 拖动后的点击不应打开卡片：在卡片上加 onClickCapture={swallowAfterDrag} */
  const swallowAfterDrag = (e: ReactMouseEvent) => {
    if (moved.current) {
      e.stopPropagation();
      e.preventDefault();
    }
  };

  return { bind, view, swallowAfterDrag };
}
