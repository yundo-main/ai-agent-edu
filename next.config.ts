import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // content/ 폴더를 서버에서 fs로 읽기 때문에 빌드 추적에 포함
  outputFileTracingIncludes: { "/**": ["./content/**/*"] },
};

export default nextConfig;
