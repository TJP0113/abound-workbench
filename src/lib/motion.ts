/** 小动效（原生 Web Animations）。系统开启「减少动态效果」时全部跳过。 */

export const reducedMotion = () => typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 复制一份元素固定在原位，用来播放「离开」动画（原元素已经移除） */
function ghostOf(el: HTMLElement): { box: HTMLElement; rect: DOMRect } {
  const rect = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  const box = document.createElement("div");
  box.setAttribute("aria-hidden", "true");
  box.inert = true;
  Object.assign(box.style, {
    position: "fixed",
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    overflow: "hidden",
    borderRadius: cs.borderRadius,
    background: cs.backgroundColor,
    boxShadow: cs.boxShadow,
    zIndex: "60",
    pointerEvents: "none",
  });
  const copy = el.cloneNode(true) as HTMLElement;
  if (el instanceof HTMLDialogElement) {
    box.append(...Array.from(copy.childNodes));
    // cloneNode 不会复制下拉框与多行文字的当前内容、滚动位置
    const from = el.querySelectorAll<HTMLElement>("select,textarea,.overflow-y-auto");
    const to = box.querySelectorAll<HTMLElement>("select,textarea,.overflow-y-auto");
    from.forEach((f, i) => {
      if (f instanceof HTMLSelectElement || f instanceof HTMLTextAreaElement) (to[i] as HTMLSelectElement).value = f.value;
      if (f.scrollTop) requestAnimationFrame(() => (to[i].scrollTop = f.scrollTop));
    });
  } else {
    copy.style.margin = "0";
    box.append(copy);
  }
  return { box, rect };
}

/** 弹窗关闭动画：在元素移除前调用；真正移除后才播放 */
export function animateDialogExit(d: HTMLDialogElement, side: boolean) {
  if (reducedMotion() || !d.open) return;
  const { box } = ghostOf(d);
  queueMicrotask(() => {
    if (d.isConnected && d.open) return; // 没有真的关闭
    const shade = document.createElement("div");
    Object.assign(shade.style, { position: "fixed", inset: "0", zIndex: "59", pointerEvents: "none", background: side ? "rgba(0,0,0,.25)" : "rgba(0,0,0,.4)" });
    document.body.append(shade, box);
    const phone = window.innerWidth < 768;
    const to = phone ? { transform: "translateY(100%)" } : side ? { transform: "translateX(100%)" } : { transform: "scale(.97)", opacity: 0 };
    const opts: KeyframeAnimationOptions = { duration: phone || side ? 200 : 140, easing: "cubic-bezier(.4,0,1,1)", fill: "forwards" };
    shade.animate({ opacity: 0 }, opts);
    const done = () => {
      box.remove();
      shade.remove();
    };
    box.animate(to, opts).finished.then(done, done);
  });
}

/** 任务换状态：卡片飞向目标栏 / 标签，再让数量跳一下。要在写入前调用。 */
export function animateTaskMove(id: string, status: string) {
  if (reducedMotion()) return;
  const el = document.querySelector<HTMLElement>(`[data-task-card="${CSS.escape(id)}"]`);
  const target = Array.from(document.querySelectorAll<HTMLElement>(`[data-drop="${status}"]`)).find((x) => x.offsetWidth > 0);
  const bump = () =>
    target?.querySelector("[data-count]")?.animate([{ transform: "scale(1)" }, { transform: "scale(1.45)" }, { transform: "scale(1)" }], { duration: 280, easing: "ease-out" });
  if (!el) {
    bump();
    return;
  }
  const { box, rect } = ghostOf(el);
  let frames = 0;
  const wait = () => {
    if (el.isConnected) {
      if (++frames < 30) requestAnimationFrame(wait); // 卡片还留在原处（例如仪表盘）就不播放
      return;
    }
    document.body.append(box);
    let to = "translateX(48px)";
    if (target) {
      const r = target.getBoundingClientRect();
      const dx = r.left + r.width / 2 - (rect.left + rect.width / 2);
      const dy = r.top + Math.min(r.height / 2, 28) - (rect.top + rect.height / 2);
      to = `translate(${dx}px, ${dy}px) scale(.25)`;
    }
    const done = () => {
      box.remove();
      bump();
    };
    box
      .animate([{ transform: "none", opacity: 1 }, { transform: to, opacity: target ? 0.2 : 0 }], { duration: target ? 300 : 200, easing: "cubic-bezier(.4,0,.6,1)", fill: "forwards" })
      .finished.then(done, done);
  };
  requestAnimationFrame(wait);
}
