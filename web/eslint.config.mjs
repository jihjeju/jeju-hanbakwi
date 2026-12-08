import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // 관광지 사진은 외부 주소라서 next/image 대신 일반 <img> 를 씁니다(이 규칙만 끔).
  { rules: { "@next/next/no-img-element": "off" } },
  // public/game 은 따로 만든 게임 "제주를 찾아서"의 빌드 결과(압축된 JS)를 복사해 둔 것이라 검사하지 않음
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "public/game/**"]),
]);

export default eslintConfig;
