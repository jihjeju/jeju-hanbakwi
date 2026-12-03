"use client";

// 해·달 스위치: 밝은 화면이면 동그란 손잡이가 달을 가려 해가 보이고, 어두운 화면이면 해를 가려 달이 보입니다.
import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/hooks/useTheme";

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const dark = theme === "dark";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="다크 모드"
      title={dark ? "밝은 화면으로" : "어두운 화면으로"}
      onClick={() => setTheme(dark ? "light" : "dark")}
      className="relative inline-flex h-7 w-12 shrink-0 items-center justify-between rounded-pill border border-line bg-sand px-1.5 md:h-8 md:w-14"
    >
      <Sun size={14} aria-hidden="true" className="text-accent" />
      <Moon size={14} aria-hidden="true" className="text-crown" />
      {/* 손잡이: 밝게면 오른쪽(달 위), 어둡게면 왼쪽(해 위) */}
      <span
        aria-hidden="true"
        className={`absolute left-0.5 top-0.5 size-[22px] rounded-full bg-surface shadow-sm ring-1 ring-line transition-transform dark:bg-line dark:ring-muted/40 duration-300 md:size-[26px] ${
          dark ? "translate-x-0" : "translate-x-[20px] md:translate-x-[24px]"
        }`}
      />
    </button>
  );
}
