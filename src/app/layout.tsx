import type { Metadata } from "next";
import "@/styles/globals.css";
import { getCurriculum } from "@/lib/content";
import ProgressProvider from "@/components/ProgressProvider";

export function generateMetadata(): Metadata {
  const c = getCurriculum();
  return { title: c.title, description: c.tagline };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600&family=Noto+Sans+KR:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap"
        />
      </head>
      <body><ProgressProvider>{children}</ProgressProvider></body>
    </html>
  );
}
