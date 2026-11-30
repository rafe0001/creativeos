import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

type CookieToSet = { name: string; value: string; options?: CookieOptions };

/** Refreshes the Supabase session on every request (Next 16 "proxy",
 *  formerly middleware) and guards the app: signed-out visitors are
 *  sent to /login, signed-in users are kept out of the auth pages. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response; // not configured yet — don't block the app

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  // Reachable while signed out. /reset is deliberately NOT in the
  // bounce-away list: the recovery link lands there carrying a fresh
  // session, and the user must be able to stay and set a new password.
  const isAuthPath = path.startsWith("/login") || path.startsWith("/signup") || path.startsWith("/forgot") || path.startsWith("/reset");
  const bounceAway = path.startsWith("/login") || path.startsWith("/signup") || path.startsWith("/forgot");

  if (!user && !isAuthPath) {
    const redirect = request.nextUrl.clone();
    redirect.pathname = "/login";
    return NextResponse.redirect(redirect);
  }
  if (user && bounceAway) {
    const redirect = request.nextUrl.clone();
    redirect.pathname = "/";
    return NextResponse.redirect(redirect);
  }
  return response;
}
