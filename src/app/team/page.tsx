"use client";

import { useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useFeedback } from "@/components/Feedback";
import { useData } from "@/components/DataProvider";
import { TopBar } from "@/components/AppShell";
import { Avatar, Button, Card, Field, Icon, Modal, ModalCancel, PageHeader, Pill, cx, useDirty } from "@/components/ui";
import { useActions } from "@/lib/actions";
import type { Member, Role } from "@/lib/types";

function MemberForm({ open, onClose, member }: { open: boolean; onClose: () => void; member?: Member }) {
  const { t } = useAuth();
  const { members } = useData();
  const { saveMember } = useActions();
  const [f, setF] = useState<Member>(
    member ?? { email: "", name: "", role: "staff", active: true, title: "", skills: "", phone: "" }
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const dirty = useDirty(f);
  const { toast } = useFeedback();
  const up = (p: Partial<Member>) => setF((o) => ({ ...o, ...p }));

  const save = async () => {
    const email = f.email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email) || !f.name.trim()) {
      setError(t("common.required"));
      return;
    }
    const admins = members.filter((m) => m.role === "admin" && m.active && m.email !== email);
    if (member?.role === "admin" && (f.role !== "admin" || !f.active) && admins.length === 0) {
      setError(t("team.lastAdmin"));
      return;
    }
    setBusy(true);
    try {
      await saveMember({ ...f, email, name: f.name.trim() });
      toast(t("common.saved"), "success");
      onClose();
    } catch (e) {
      console.error(e);
      setError(t("err.generic"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      dirty={dirty}
      title={member ? t("team.edit") : t("team.add")}
      footer={
        <>
          {error && <span className="mr-auto self-center text-[13px] text-danger">{error}</span>}
          <ModalCancel />
          <Button variant="primary" onClick={save} disabled={busy}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <Field label={t("team.email")} hint={t("team.emailHint")} required>
        <input className="field" type="email" disabled={!!member} value={f.email} onChange={(e) => up({ email: e.target.value })} />
      </Field>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label={t("team.name")} required>
          <input className="field" value={f.name} onChange={(e) => up({ name: e.target.value })} />
        </Field>
        <Field label={t("team.role")}>
          <select className="field" value={f.role} onChange={(e) => up({ role: e.target.value as Role })}>
            <option value="staff">{t("role.staff")}</option>
            <option value="admin">{t("role.admin")}</option>
          </select>
        </Field>
        <Field label={t("team.titleField")}>
          <input className="field" value={f.title ?? ""} onChange={(e) => up({ title: e.target.value })} />
        </Field>
        <Field label={t("team.phone")}>
          <input className="field" value={f.phone ?? ""} onChange={(e) => up({ phone: e.target.value })} />
        </Field>
      </div>
      <Field label={t("team.skills")}>
        <input className="field" value={f.skills ?? ""} onChange={(e) => up({ skills: e.target.value })} />
      </Field>
      {member && (
        <label className="flex items-center gap-2 text-[14px]">
          <input type="checkbox" className="w-5 h-5 accent-[#EC1C24]" checked={f.active} onChange={(e) => up({ active: e.target.checked })} />
          {t("team.active")}
        </label>
      )}
    </Modal>
  );
}

export default function TeamPage() {
  const { t, isAdmin, member: me } = useAuth();
  const { members, tasks } = useData();
  const [form, setForm] = useState<{ member?: Member } | null>(null);

  const openCount = (email: string) => tasks.filter((x) => x.status !== "done" && x.assigneeEmails.includes(email)).length;
  const rolePill = (m: Member) =>
    m.active ? (
      <Pill bg={m.role === "admin" ? "#E9ECFB" : "#EDEDEA"} fg={m.role === "admin" ? "#2D45C8" : "#3A3C40"}>
        {t(`role.${m.role}`)}
      </Pill>
    ) : (
      <Pill bg="#EDEDEA" fg="#5F6166">
        {t("team.inactive")}
      </Pill>
    );

  if (!isAdmin) return <Card>{t("err.permission")}</Card>;

  return (
    <>
      <PageHeader
        title={t("team.title")}
        actions={
          <>
            <TopBar />
            <Button variant="primary" onClick={() => setForm({})}>
              <Icon name="plus" size={16} />
              {t("team.add")}
            </Button>
          </>
        }
      />
      {/* 手机：名片列表，点一下编辑 */}
      <ul className="md:hidden list-none m-0 p-0 bg-card rounded-[24px] overflow-hidden">
        {members.map((m) => (
          <li key={m.email} className="border-b border-[#F0F0EC] last:border-b-0">
            <button
              type="button"
              onClick={() => setForm({ member: m })}
              className={cx("w-full px-4 py-3.5 flex items-center gap-3 text-left cursor-pointer", !m.active && "opacity-60")}
            >
              <Avatar name={m.name} email={m.email} size={40} />
              <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                <span className="text-[15px] font-medium truncate">
                  {m.name}
                  {m.email === me?.email && <span className="text-faint font-normal">{t("team.self")}</span>}
                </span>
                <span className="text-[12px] text-muted truncate">{m.email}</span>
                <span className="text-[12px] text-muted break-words">
                  {[m.title, m.skills, `${t("team.openTasks")} ${openCount(m.email)}`].filter(Boolean).join(" · ")}
                </span>
              </span>
              {rolePill(m)}
              <span className="text-faint flex-none">
                <Icon name="right" size={16} />
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="max-md:hidden bg-card rounded-[24px] overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-[14px]">
          <thead>
            <tr className="text-left text-muted text-[12px]">
              {["team.name", "team.email", "team.role", "team.titleField", "team.skills", "team.openTasks", ""].map((k, i) => (
                <th key={i} scope="col" className="px-4 py-3.5 font-medium border-b border-[#EAEAE5]">
                  {k ? t(k) : ""}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.email} className={m.active ? "" : "opacity-60"}>
                <td className="px-4 py-3 border-b border-[#F0F0EC]">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={m.name} email={m.email} size={32} />
                    <span className="font-medium">
                      {m.name}
                      {m.email === me?.email && <span className="text-faint font-normal">{t("team.self")}</span>}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3 border-b border-[#F0F0EC] text-ink-2">{m.email}</td>
                <td className="px-4 py-3 border-b border-[#F0F0EC]">
                  {rolePill(m)}
                </td>
                <td className="px-4 py-3 border-b border-[#F0F0EC] text-ink-2">{m.title || "—"}</td>
                <td className="px-4 py-3 border-b border-[#F0F0EC] text-ink-2">{m.skills || "—"}</td>
                <td className="px-4 py-3 border-b border-[#F0F0EC] font-semibold" style={{ fontFamily: "var(--font-display)" }}>
                  {openCount(m.email)}
                </td>
                <td className="px-4 py-3 border-b border-[#F0F0EC] text-right">
                  <Button size="sm" onClick={() => setForm({ member: m })}>
                    {t("common.edit")}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {form && <MemberForm open member={form.member} onClose={() => setForm(null)} />}
    </>
  );
}
