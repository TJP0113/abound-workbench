"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";

/** 用户在系统里开启「减少动态效果」时为 true */
export function reducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * 滑动指示块：容器内带 data-active="true" 的子元素位置，
 * 返回一个绝对定位的样式，用来画会「滑过去」的选中底色。
 * 第一次量到位置时不做过渡，避免从左上角飞进来。
 */
export function useIndicator<T extends HTMLElement = HTMLDivElement>(active: unknown) {
  const ref = useRef<T>(null);
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const a = el.querySelector<HTMLElement>('[data-active="true"]');
      if (!a || a.offsetWidth === 0) return setBox(null);
      setBox((b) => {
        // 用实际（含小数）位置，避免底色比按钮宽 1px
        const r = a.getBoundingClientRect();
        const c = el.getBoundingClientRect();
        const n = {
          x: r.left - c.left - el.clientLeft + el.scrollLeft,
          y: r.top - c.top - el.clientTop + el.scrollTop,
          w: r.width,
          h: r.height,
        };
        return b && b.x === n.x && b.y === n.y && b.w === n.w && b.h === n.h ? b : n;
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    Array.from(el.children).forEach((c) => ro.observe(c));
    return () => ro.disconnect();
  }, [active]);

  useLayoutEffect(() => {
    if (box && !ready) {
      const id = requestAnimationFrame(() => setReady(true));
      return () => cancelAnimationFrame(id);
    }
  }, [box, ready]);

  const style: CSSProperties | undefined = box
    ? {
        position: "absolute",
        left: box.x,
        top: box.y,
        width: box.w,
        height: box.h,
        transition: ready ? "left .28s cubic-bezier(.2,.8,.2,1), top .28s cubic-bezier(.2,.8,.2,1), width .28s cubic-bezier(.2,.8,.2,1), height .28s cubic-bezier(.2,.8,.2,1)" : "none",
        pointerEvents: "none",
      }
    : undefined;
  return { ref, style, show: !!box };
}

/**
 * FLIP：容器里带 data-flip="id" 的元素位置一变，就从旧位置平滑移到新位置。
 * 位置以容器为基准，页面滚动不会误触发。
 * from：指定某个 id 的起点（例如拖动放手的位置，用视窗座标）。
 */
export function useFlip<T extends HTMLElement = HTMLDivElement>(deps: unknown[], from?: { current: { id: string; rect: DOMRect; where?: string } | null }) {
  const ref = useRef<T>(null);
  const prev = useRef<Map<string, { x: number; y: number }>>(new Map());

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const base = root.getBoundingClientRect();
    const next = new Map<string, { x: number; y: number }>();
    const els = root.querySelectorAll<HTMLElement>("[data-flip]");
    const animate = !reducedMotion() && prev.current.size > 0;
    const forced = from?.current;
    let used = false;
    els.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0) return;
      const id = el.dataset.flip!;
      const pos = { x: r.left - base.left, y: r.top - base.top };
      next.set(id, pos);
      if (!animate) return;
      let dx: number, dy: number;
      const forcedHere = !!forced && forced.id === id && (!forced.where || el.closest<HTMLElement>("[data-drop]")?.dataset.drop === forced.where);
      if (forcedHere) {
        used = true;
        dx = forced.rect.left - r.left;
        dy = forced.rect.top - r.top;
      } else {
        const p = prev.current.get(id);
        if (!p) return;
        dx = p.x - pos.x;
        dy = p.y - pos.y;
      }
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }], {
        duration: 320,
        easing: "cubic-bezier(.2,.8,.2,1)",
      });
    });
    if (used) from!.current = null;
    prev.current = next;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return ref;
}

/**
 * 弹窗退场：在弹窗关闭或卸载前，复制一份画面放在原位，播放淡出 / 滑出，再移除。
 * 复制品不接收点击，也不影响焦点。
 */
export function playModalExit(d: HTMLDialogElement, kind: "side" | "center") {
  if (!d.open || reducedMotion()) return;
  const r = d.getBoundingClientRect();
  if (r.width === 0) return;
  const bd = document.createElement("div");
  bd.className = "modal-ghost-backdrop";
  bd.style.background = kind === "side" ? "rgba(0,0,0,.25)" : "rgba(0,0,0,.4)";
  bd.setAttribute("aria-hidden", "true");
  const g = document.createElement("div");
  g.className = `modal-ghost ${d.className.replace(/\banimate-[\w-]+/g, "")}`;
  g.dataset.kind = kind;
  g.setAttribute("aria-hidden", "true");
  g.setAttribute("inert", "");
  Object.assign(g.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, maxHeight: "none" });
  Array.from(d.childNodes).forEach((n) => g.appendChild(n.cloneNode(true)));
  // 复制滚动位置，避免内容跳回顶部
  const src = d.querySelectorAll<HTMLElement>(".overflow-y-auto");
  const dst = g.querySelectorAll<HTMLElement>(".overflow-y-auto");
  src.forEach((s, i) => dst[i] && (dst[i].scrollTop = s.scrollTop));
  document.body.append(bd, g);
  src.forEach((s, i) => dst[i] && (dst[i].scrollTop = s.scrollTop));
  const done = () => {
    bd.remove();
    g.remove();
  };
  g.addEventListener("animationend", done, { once: true });
  window.setTimeout(done, 400);
}
