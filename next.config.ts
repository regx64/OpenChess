// 번들 분석기 설정
const withBundleAnalyzer = require("@next/bundle-analyzer")({
  enabled: process.env.ANALYZE === "true",
});

/** @type {import('next').NextConfig} */
const nextConfig: import("next").NextConfig = {
  // 오프닝 문서(openings/*.mdx)와 본문의 용어 풀이(wiki/)를 런타임에 읽으므로 standalone 출력에 포함
  outputFileTracingIncludes: {
    "/openings/[...slugs]": ["./openings/**/*", "./wiki/**/*"],
    "/openings": ["./openings/**/*"],
    "/": ["./openings/**/*"],
  },

  // 프로덕션 최적화
  output: "standalone" as const,

  // 컴파일러 최적화
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },

  // 이미지 최적화 설정
  images: {
    unoptimized: false,
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 60,
    formats: ["image/webp"],
  },

  // 실험적 기능으로 최적화
  experimental: {
    optimizePackageImports: ["@/components", "@/lib", "@/hooks"],
    optimizeCss: true,
  },
};

module.exports = withBundleAnalyzer(nextConfig);
