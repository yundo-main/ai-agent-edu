import { allSlideParams, readSlide } from "@/lib/content";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return allSlideParams();
}

export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const body = readSlide(path.map(decodeURIComponent));
  if (!body) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      // SVG 안의 스크립트 실행 차단 (img로만 표시하지만 직접 열었을 때도 안전하게)
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
