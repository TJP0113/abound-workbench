"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "./AuthProvider";
import { useData } from "./DataProvider";
import { Avatar, Icon, cx } from "./ui";
import { GlobalSearch } from "./GlobalSearch";
import { QuickCreate } from "./QuickCreate";
import { useActions } from "@/lib/actions";
import { formatDateTime } from "@/lib/dates";
import { refreshPush } from "@/lib/push";

const NAV = [
  { href: "/", key: "nav.dashboard", icon: "dashboard" },
  { href: "/projects", key: "nav.projects", icon: "folder" },
  { href: "/tasks", key: "nav.tasks", icon: "check" },
  { href: "/calendar", key: "nav.calendar", icon: "calendar" },
  { href: "/team", key: "nav.team", icon: "team", admin: true },
  { href: "/settings", key: "nav.settings", icon: "settings" },
];

function isActive(path: string, href: string) {
  return href === "/" ? path === "/" : path.startsWith(href);
}

export function LangToggle({ dark }: { dark?: boolean }) {
  const { lang, setLang } = useAuth();
  return (
    <div
      role="group"
      aria-label="Language / 界面语言"
      className={cx("flex p-[3px] rounded-full box-border", "h-11", dark ? "bg-[#2C2926]" : "border border-line bg-white")}
    >
      {(["zh", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={lang === l}
          onClick={() => setLang(l)}
          className={cx(
            "rounded-full font-semibold cursor-pointer",
            "px-3.5 text-[12.5px]",
            lang === l ? (dark ? "bg-white text-ink" : "bg-ink text-white") : dark ? "text-[#C9CAD0]" : "text-muted"
          )}
        >
          {l === "zh" ? "中文" : "EN"}
        </button>
      ))}
    </div>
  );
}

function NotificationBell({ dark }: { dark?: boolean }) {
  const { t, lang } = useAuth();
  const { notifications } = useData();
  const { markRead } = useActions();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const unread = notifications.filter((n) => !n.read);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  return (
    <div className="relative" ref={boxRef}>
      <button
        type="button"
        aria-label={`${t("notif.title")}${unread.length ? ` (${unread.length})` : ""}`}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cx(
          "relative rounded-full flex items-center justify-center cursor-pointer",
          dark ? "w-11 h-11 bg-[#2C2926] text-white" : "w-11 h-11 border border-line bg-white text-ink"
        )}
      >
        <Icon name="bell" />
        {unread.length > 0 && (
          <span
            aria-hidden="true"
            className={cx(
              "absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-brand text-white text-[10px] font-bold flex items-center justify-center ring-2",
              dark ? "ring-nav" : "ring-white"
            )}
          >
            {unread.length > 9 ? "9+" : unread.length}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-[52px] z-30 w-[min(360px,calc(100vw-32px))] bg-white rounded-[20px] shadow-[0_16px_40px_rgba(0,0,0,.16)] overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-line-soft">
            <span className="text-[14px] font-bold">{t("notif.title")}</span>
            {unread.length > 0 && (
              <button type="button" className="text-[12px] font-semibold text-accent-dark cursor-pointer" onClick={() => markRead(unread.map((n) => n.id))}>
                {t("notif.markAll")}
              </button>
            )}
          </div>
          <div className="max-h-[420px] overflow-y-auto">
            {notifications.length === 0 && <div className="px-4 py-8 text-center text-[13px] text-faint">{t("notif.empty")}</div>}
            {notifications.slice(0, 40).map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  if (!n.read) markRead([n.id]);
                  setOpen(false);
                  router.push(n.link);
                }}
                className={cx(
                  "w-full text-left px-4 py-3 border-b border-line-soft flex gap-3 cursor-pointer hover:bg-well",
                  !n.read && "bg-[#FFF6F4]"
                )}
              >
                <span aria-hidden="true" className={cx("mt-1.5 w-2 h-2 rounded-full flex-none", n.read ? "bg-transparent" : "bg-brand")} />
                <span className="flex flex-col gap-1">
                  <span className="text-[13px] leading-snug">{lang === "zh" ? n.text : n.textEn}</span>
                  <span className="text-[12px] text-faint">{formatDateTime(n.createdAt, lang)}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function TopBar() {
  return (
    <div className="hidden md:flex items-center gap-2.5">
      <LangToggle />
      <NotificationBell />
    </div>
  );
}

/** 资料载入中：灰色占位卡片，大致对应页面结构，避免载入完成时画面跳动 */
function PageSkeleton({ label }: { label: string }) {
  const bar = "rounded-full bg-[#E9E6E1]";
  return (
    <div role="status" aria-busy="true" aria-label={label} className="flex flex-col gap-4 md:gap-5 animate-shimmer">
      <div className="flex flex-col gap-2.5 py-1">
        <div className={cx(bar, "h-7 w-40")} />
        <div className={cx(bar, "h-3.5 w-56 max-w-full")} />
      </div>
      <div className="grid gap-4 md:gap-5 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="bg-card rounded-[24px] p-5 flex flex-col gap-4">
            <div className={cx(bar, "h-4 w-28")} />
            <div className={cx(bar, "h-3 w-full")} />
            <div className={cx(bar, "h-3 w-4/5")} />
            <div className={cx(bar, "h-3 w-3/5")} />
            <div className={cx(bar, "h-10 w-full mt-2")} />
          </div>
        ))}
      </div>
      <div className="bg-card rounded-[24px] p-5 flex flex-col gap-4">
        <div className={cx(bar, "h-4 w-32")} />
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={cx(bar, "h-3", i % 2 ? "w-2/3" : "w-full")} />
        ))}
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}

function FullScreenMessage({ children }: { children: ReactNode }) {
  return <div className="min-h-dvh flex items-center justify-center p-6 text-[14px] text-muted">{children}</div>;
}

export function AppShell({ children }: { children: ReactNode }) {
  const { state, member, isAdmin, t, lang, signOut, api } = useAuth();
  const { loaded } = useData();
  const path = usePathname();
  const router = useRouter();
  const isLogin = path === "/login";

  useEffect(() => {
    if (isLogin) return;
    if (state === "signedOut" || state === "denied" || state === "inactive" || state === "unconfigured") router.replace("/login");
  }, [state, isLogin, router]);

  // 打开工作台时、之后每 5 分钟，从 Google Calendar 读回改动
  useEffect(() => {
    if (state !== "ready") return;
    const run = () => api("/api/gcal/sync", { pullOnly: true }).catch(() => {});
    const first = setTimeout(run, 3000);
    refreshPush(api);
    // 管理员打开时做例行检查（社交媒体周期、日常事务、资料调整）
    if (isAdmin) api("/api/maintenance").catch(() => {});
    const iv = setInterval(run, 5 * 60 * 1000);
    return () => {
      clearTimeout(first);
      clearInterval(iv);
    };
  }, [state, api, isAdmin]);

  // Ctrl / ⌘ K：全站搜索（已有弹窗打开时不叠加）
  const [searching, setSearching] = useState(false);
  const ready = state === "ready" && loaded && !isLogin;
  useEffect(() => {
    if (!ready) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!document.querySelector("dialog[open]")) setSearching(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ready]);

  if (isLogin) return <>{children}</>;
  if (state !== "ready" || !member) return <FullScreenMessage>{t("common.loading")}</FullScreenMessage>;

  const items = NAV.filter((n) => !n.admin || isAdmin);
  // 手机底部最多 5 个：不放「员工」，确保「设置」（开启通知）一定在
  const mobileItems = items.filter((n) => n.href !== "/team");

  const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent);
  const lastBackup = member.lastBackupAt || 0;
  const backupDue = isAdmin && Date.now() - lastBackup > 30 * 86400000;

  return (
    <div className="min-h-dvh bg-paper md:bg-frame md:p-3">
      <div className="md:flex md:gap-2.5 md:p-2.5 md:rounded-[32px] md:bg-nav md:min-h-[calc(100vh-24px)]">
        <nav
          aria-label="Main"
          className="hidden md:flex md:w-[248px] md:flex-none flex-col gap-4 px-1 pt-3.5 pb-1 md:sticky md:top-[22px] md:h-[calc(100vh-44px)] box-border"
        >
          <div className="px-3 flex flex-col gap-1.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-on-dark.png" alt="ABOUND CREATION" className="h-[32px] w-auto self-start" />
            <div className="text-[12px] text-[#A39D95]">{t("app.sub")}</div>
          </div>
          <button
            type="button"
            onClick={() => setSearching(true)}
            aria-keyshortcuts="Control+K Meta+K"
            className="h-11 px-4 flex-none rounded-full bg-nav-card text-[#C9C4BD] hover:text-white text-[13.5px] flex items-center gap-2.5 cursor-pointer"
          >
            <Icon name="search" size={16} />
            {t("common.search")}
            <kbd className="ml-auto font-sans text-[12px] text-[#A39D95]">{isMac ? "⌘ K" : "Ctrl K"}</kbd>
          </button>
          <div className="flex flex-col gap-0.5 p-2 rounded-[24px] bg-nav-card">
            {items.map((n) => {
              const active = isActive(path, n.href);
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  aria-current={active ? "page" : undefined}
                  className={cx(
                    "flex items-center gap-3 min-h-12 px-2 rounded-[16px] no-underline text-[14px] transition-colors",
                    active ? "bg-nav-item text-white font-semibold" : "text-[#C9C4BD] hover:text-white hover:bg-[#322E2B]"
                  )}
                >
                  <span className={cx("w-[34px] h-[34px] rounded-full flex items-center justify-center flex-none", active ? "bg-brand text-white" : "bg-[#34302D]")}>
                    <Icon name={n.icon} size={17} />
                  </span>
                  {t(n.key)}
                </Link>
              );
            })}
          </div>
          <div className="flex-1" />
          {backupDue && (
            <div className="bg-white rounded-[22px] p-4 flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <span className="text-[13px] font-semibold text-ink">{t("backup.title")}</span>
                <span className="text-[12px] leading-snug text-muted">
                  {lastBackup ? t("backup.last", { time: formatDateTime(lastBackup, lang) }) : t("backup.never")}
                </span>
              </div>
              <Link href="/settings#backup" className="h-10 rounded-full bg-well text-ink text-[13px] font-semibold no-underline flex items-center justify-center hover:bg-[#EFECE8]">
                {t("backup.export")}
              </Link>
            </div>
          )}
          <div className="flex items-center gap-2.5 p-3 rounded-[22px] bg-nav-card">
            <Avatar name={member.name} email={member.email} size={40} />
            <div className="flex flex-col gap-0.5 min-w-0 flex-1">
              <span className="text-[13.5px] text-white font-medium truncate">{member.name}</span>
              <span className="text-[12px] text-[#A39D95]">{t(`role.${member.role}`)}</span>
            </div>
            <button
              type="button"
              onClick={() => signOut()}
              aria-label={t("nav.signOut")}
              title={t("nav.signOut")}
              className="w-10 h-10 rounded-full flex items-center justify-center text-[#C9C4BD] hover:text-white hover:bg-[#34302D] cursor-pointer"
            >
              <Icon name="logout" size={17} />
            </button>
          </div>
        </nav>

        <div className="flex-1 min-w-0 pb-[calc(64px+env(safe-area-inset-bottom))] md:pb-0 md:bg-paper md:rounded-[26px]">
          <div className="md:hidden sticky top-0 z-20 bg-nav text-white pl-4 pr-2.5 pt-[max(6px,env(safe-area-inset-top))] pb-1.5 flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-on-dark.png" alt="ABOUND CREATION" className="h-[24px] w-auto mr-auto" />
            <button
              type="button"
              aria-label={t("search.title")}
              onClick={() => setSearching(true)}
              className="w-11 h-11 rounded-full flex items-center justify-center bg-[#2C2926] text-white cursor-pointer"
            >
              <Icon name="search" />
            </button>
            <NotificationBell dark />
          </div>
          <main key={path} className="animate-page-in px-4 sm:px-6 lg:px-7 pt-4 md:pt-5 pb-24 md:pb-10 flex flex-col gap-4 md:gap-5 max-w-[1600px]">
            {loaded ? children : <PageSkeleton label={t("common.loading")} />}
          </main>
        </div>
      </div>

      <nav
        aria-label="Mobile"
        className="md:hidden fixed bottom-0 inset-x-0 z-20 grid bg-nav rounded-t-[22px] px-2 pt-1.5 pb-[max(6px,env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgba(0,0,0,.12)] after:absolute after:top-full after:inset-x-0 after:h-24 after:bg-nav"
        style={{ gridTemplateColumns: `repeat(${mobileItems.length}, minmax(0, 1fr))` }}
      >
        {mobileItems.map((n) => {
          const active = isActive(path, n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              aria-current={active ? "page" : undefined}
              onClick={(e) => {
                // 已在这一页：再点一次回到顶部
                if (path !== n.href) return;
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={cx(
                "min-h-[50px] rounded-[18px] flex flex-col items-center justify-center gap-0.5 no-underline text-[12px] font-medium",
                active ? "bg-brand text-white" : "text-[#A39D95] hover:text-white"
              )}
            >
              <Icon name={n.icon} size={19} />
              {t(n.key)}
            </Link>
          );
        })}
      </nav>

      {ready && <QuickCreate />}
      {ready && searching && <GlobalSearch onClose={() => setSearching(false)} />}
    </div>
  );
}
