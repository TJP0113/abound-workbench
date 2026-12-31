"use client";

import { useCallback, useState } from "react";
import { useAuth } from "@/components/AuthProvider";

/** 像 useState，但离开页面再回来（或刷新）时保留；关闭分页后清除。按登录账号分开记。 */
export function useStickyState<T extends string>(name: string, initial: T): [T, (v: T) => void] {
  const { member } = useAuth();
  const key = `abound.ui.${member?.email ?? ""}.${name}`;
  const [value, setValue] = useState<T>(() => {
    try {
      return (sessionStorage.getItem(key) as T | null) ?? initial;
    } catch {
      return initial;
    }
  });
  const set = useCallback(
    (v: T) => {
      setValue(v);
      try {
        sessionStorage.setItem(key, v);
      } catch {
        /* 无痕模式等：只在当前页面有效 */
      }
    },
    [key]
  );
  return [value, set];
}
