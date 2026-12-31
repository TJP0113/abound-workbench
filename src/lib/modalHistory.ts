/**
 * 让手机的返回键 / 返回手势只关闭弹窗，不离开页面。
 * 打开弹窗时在浏览记录加一格（网址不变）；按返回时由弹窗决定关闭或保留。
 */
type Entry = { id: string; path: string; onBack: () => boolean }; // onBack 返回 true = 已关闭，false = 保留弹窗

let stack: Entry[] = [];
let ignore = 0; // 自己触发的 history.back() 不处理
const releasing = new Map<string, ReturnType<typeof setTimeout>>();

const marker = (): string | undefined => (window.history.state as { __modal?: string } | null)?.__modal;
const push = (id: string) => window.history.pushState({ ...window.history.state, __modal: id }, "");

function onPop() {
  if (ignore > 0) {
    ignore--;
    return;
  }
  const top = stack[stack.length - 1];
  if (!top || marker() === top.id) return;
  if (window.location.pathname !== top.path) {
    stack = [];
    return;
  }
  stack.pop();
  if (!top.onBack()) {
    push(top.id);
    stack.push(top);
  }
}

if (typeof window !== "undefined") window.addEventListener("popstate", onPop);

export function openEntry(id: string, onBack: () => boolean) {
  const t = releasing.get(id);
  if (t) {
    clearTimeout(t);
    releasing.delete(id);
    const e = stack.find((x) => x.id === id);
    if (e) {
      e.onBack = onBack;
      return;
    }
  }
  push(id);
  stack.push({ id, path: window.location.pathname, onBack });
}

/** 弹窗已关闭：把加的那一格收回 */
export function closeEntry(id: string) {
  releasing.set(
    id,
    setTimeout(() => {
      releasing.delete(id);
      if (!stack.some((x) => x.id === id)) return;
      stack = stack.filter((x) => x.id !== id);
      if (marker() === id) {
        ignore++;
        window.history.back();
      }
    }, 0)
  );
}

/** 从弹窗直接前往另一页：用新页面取代弹窗那一格，返回时才不会多按一次 */
export function goFromModal(router: { push: (h: string) => void; replace: (h: string) => void }, href: string) {
  const inModal = !!marker() && stack.length > 0;
  stack = [];
  if (inModal) router.replace(href);
  else router.push(href);
}
