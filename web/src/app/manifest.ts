// 홈 화면 설치용 매니페스트 (/manifest.webmanifest). Next.js 가 <link rel="manifest"> 를 붙여 줍니다. 내용은 lib/pwa.ts
import type { MetadataRoute } from "next";
import { buildManifest } from "@/lib/pwa";

export default function manifest(): MetadataRoute.Manifest {
  return buildManifest();
}
