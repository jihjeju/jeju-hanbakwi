"use client";

// GPX 내보내기: 코스를 .gpx 파일로 내려받음 → 가민 커넥트 "코스 가져오기", 애플워치 러닝 앱 등에 넣어 달릴 수 있음.
import { Download } from "lucide-react";
import { courseGpx, gpxFileName } from "@/lib/gpx";
import type { Course } from "@/lib/types";
import { btnOutline } from "./ui";

// pagePath: GPX 안에 넣는 이 코스 화면 주소 (아트런처럼 코스 번호가 없는 화면은 직접 넘김)
export function GpxButton({ course, pagePath }: { course: Pick<Course, "id" | "name" | "path" | "profile">; pagePath?: string }) {
  function download() {
    const gpx = courseGpx(course, `${window.location.origin}${pagePath ?? `/courses/${course.id}`}`);
    const url = URL.createObjectURL(new Blob([gpx], { type: "application/gpx+xml" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = gpxFileName(course.name);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <button type="button" onClick={download} className={btnOutline} title="가민·애플워치 등에 넣을 GPX 파일">
      <Download size={16} aria-hidden="true" /> GPX 내보내기
    </button>
  );
}
