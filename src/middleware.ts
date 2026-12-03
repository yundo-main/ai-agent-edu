import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * 요청마다 Supabase 세션 토큰을 갱신해 쿠키에 다시 심는다.
 * 이게 없으면 액세스 토큰이 만료된 뒤 로그인이 풀린 것처럼 보인다.
 * Supabase 값이 없으면 아무것도 하지 않는다 (로그인 꺼짐 상태).
 */
export async function middleware(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let response = NextResponse.next({ request });
  if (!url || !anonKey) return response;

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });

  // getUser()가 만료된 토큰을 갱신한다. 결과는 쓰지 않는다
  await supabase.auth.getUser();
  return response;
}

export const config = {
  // 정적 파일·슬라이드 자산·이미지는 건너뛴다
  matcher: ["/((?!_next/static|_next/image|content-assets|favicon.ico|icon.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
