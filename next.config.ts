import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // 개발 서버(next dev)에만 적용된다. localhost가 아닌 127.0.0.1로 접속해도 실시간 반영 연결과 화면 스크립트가 막히지 않게 한다. 운영 빌드에는 영향이 없다.
  allowedDevOrigins: ["127.0.0.1"],
};

export default nextConfig;
