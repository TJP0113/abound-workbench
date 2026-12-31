"use client";

import { useCallback } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useFeedback } from "@/components/Feedback";
import { useActions } from "./actions";
import { UNDO_MS, cancelDeferred, defer } from "./defer";
import { formatDate } from "./dates";
import { animateTaskMove } from "./motion";
import { setOverlay } from "./taskOverlay";
import type { Task, TaskStatus } from "./types";

/** 任务的快捷操作：换状态、完成日常事务、改期、删除。都会显示提示，并可在几秒内撤销。 */
export function useTaskMoves() {
  const { t, lang, isAdmin, api } = useAuth();
  const { toast } = useFeedback();
  const { setTaskStatus, undoTaskStatus, updateTask, deleteTask, restoreTask } = useActions();

  const statusName = useCallback((s: TaskStatus) => t(s === "done" ? "status.taskDone" : `status.${s}`), [t]);

  const move = useCallback(
    async (task: Task, status: TaskStatus, note?: string) => {
      if (cancelDeferred(`routine:${task.id}`)) setOverlay(task.id, null); // 刚标完成又改状态
      animateTaskMove(task.id, status);
      try {
        await setTaskStatus(task, status, note);
      } catch (e) {
        console.error(e);
        toast(t("err.permission"));
        return false;
      }
      // 员工不能把任务改回「需修改」或「已完成」（数据库权限），这种情况不提供撤销
      const canUndo = isAdmin || ["todo", "doing", "review"].includes(task.status);
      toast(
        t("toast.moved", { status: statusName(status) }),
        "success",
        canUndo
          ? {
              label: t("common.undo"),
              onClick: async () => {
                try {
                  if (!(await undoTaskStatus(task, status))) toast(t("toast.changed"), "info");
                } catch (e) {
                  console.error(e);
                  toast(t("err.permission"));
                }
              },
            }
          : undefined
      );
      return true;
    },
    [setTaskStatus, undoTaskStatus, toast, t, isAdmin, statusName]
  );

  /** 日常事务完成后服务器会立刻建立下一次，所以先在画面上显示完成，过了撤销时间才送出 */
  const complete = useCallback(
    (task: Task) => {
      const key = `routine:${task.id}`;
      animateTaskMove(task.id, "done");
      setOverlay(task.id, { status: "done", updatedAt: Date.now() });
      defer(key, async () => {
        try {
          await api("/api/routine/complete", { id: task.id }, { keepalive: true });
          setTimeout(() => setOverlay(task.id, null), 3000);
        } catch (e) {
          console.error(e);
          setOverlay(task.id, null);
          toast(t("err.permission"));
        }
      });
      toast(t("toast.completed"), "success", {
        label: t("common.undo"),
        onClick: () => {
          if (cancelDeferred(key)) setOverlay(task.id, null);
          else toast(t("toast.tooLate"), "info");
        },
      });
    },
    [api, toast, t]
  );

  const reschedule = useCallback(
    async (task: Task, due: string) => {
      if (!due || due === task.due) return;
      try {
        await updateTask(task.id, { due }, task);
        toast(t("toast.rescheduled", { date: formatDate(due, lang) }), "success", {
          label: t("common.undo"),
          onClick: () => updateTask(task.id, { due: task.due }, task).catch(() => toast(t("err.permission"))),
        });
      } catch (e) {
        console.error(e);
        toast(t("err.permission"));
      }
    },
    [updateTask, toast, t, lang]
  );

  const remove = useCallback(
    async (task: Task) => {
      try {
        await deleteTask(task.id);
        toast(t("toast.deleted"), "success", {
          label: t("common.undo"),
          duration: UNDO_MS + 3000,
          onClick: () => restoreTask(task).catch(() => toast(t("err.generic"))),
        });
        return true;
      } catch (e) {
        console.error(e);
        toast(t("err.permission"));
        return false;
      }
    },
    [deleteTask, restoreTask, toast, t]
  );

  return { move, complete, reschedule, remove };
}
