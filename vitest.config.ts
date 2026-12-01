import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL("./", import.meta.url));

// Sites 빌드 설정을 불러오거나 합치지 않는 독립 테스트 설정이다.
// 그 설정의 플러그인은 runtime/selected/*를 Sites 런타임으로 바꾸므로, 여기서는 앱 플러그인 없이 Node 런타임을 그대로 테스트한다.
export default defineConfig({
  resolve: {
    // tsconfig.json의 paths를 그대로 옮긴다(@notebook-runtime/* → runtime/selected/*, @/* → 저장소 루트).
    alias: [
      { find: /^@notebook-runtime\/(.*)$/, replacement: `${root}runtime/selected/$1` },
      { find: /^@\/(.*)$/, replacement: `${root}$1` },
    ],
  },
  test: {
    environment: "node",
    include: ["{app,runtime,db}/**/*.test.ts"],
    globalSetup: ["test/global-setup.ts"],
    setupFiles: ["test/setup.ts"],
    coverage: {
      provider: "v8",
      // Vitest 5는 glob 문자가 없는 항목을 폴더로 바꾼다(app/note.ts → app/note.ts/**).
      // 그래서 app/note.ts와 app/*-model.ts를 같은 범위의 glob 하나로 적는다.
      include: ["app/{note,*-model}.ts", "runtime/*.ts", "runtime/node/**/*.ts", "db/postgres/**/*.ts"],
      exclude: ["runtime/sites/**", "runtime/selected/**", "**/*.test.ts"],
      reporter: ["text", "json-summary", "json"],
      reportsDirectory: "coverage",
      // @MX:NOTE: [AUTO] 아래 네 임계값은 PostgreSQL 18과 함께 돌린 전체 실행(npm run test:db -- --coverage)의 측정값을 정수로 내린 래칫 하한이다(U3). thresholds.autoUpdate는 켜지 않고, 근거 없이 값을 낮추지 않는다. DB 테스트를 건너뛰는 실행이나 일부 파일만 도는 실행이 하한 때문에 실패하는 것은 정상이다(R6).
      // @MX:SPEC: SPEC-INFRA-001
      thresholds: {
        lines: 59,
        functions: 59,
        branches: 41,
        statements: 55,
      },
    },
  },
});
