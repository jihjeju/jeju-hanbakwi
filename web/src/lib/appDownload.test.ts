import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { APP_DOWNLOAD } from "./brand";

describe("안드로이드 앱 받기", () => {
  it("버튼 주소의 설치 파일이 public 에 있음", () => {
    const file = path.resolve(import.meta.dirname, "../../public", APP_DOWNLOAD.href.slice(1));
    expect(existsSync(file)).toBe(true);
    expect(statSync(file).size).toBeGreaterThan(1_000_000);
    expect(APP_DOWNLOAD.href.endsWith(APP_DOWNLOAD.fileName)).toBe(true);
  });
});
