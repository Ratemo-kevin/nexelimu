import { NextResponse, type NextRequest } from "next/server";

export function proxy(req: NextRequest) {
  const host = req.headers.get("host") || "";
  const url = req.nextUrl.clone();

  // Extract tenant subdomain for *.nexelimu.com or *.localhost:3000
  const rootDomains = ["nexelimu.com", "https://nexelimu.com", "localhost:3000", "127.0.0.1:3000"];
  const isRoot = rootDomains.includes(host) || host.endsWith(".vercel.app") || host.startsWith("169.254.") || host.startsWith("192.168.");

  if (!isRoot) {
    const sub = host.split(".")[0];
    if (sub && sub !== "www" && !url.pathname.startsWith("/api") && !url.pathname.startsWith("/_next")) {
      url.pathname = `/s/${sub}${url.pathname === "/" ? "" : url.pathname}`;
      const res = NextResponse.rewrite(url);
      res.headers.set("X-Frame-Options", "DENY");
      res.headers.set("X-Content-Type-Options", "nosniff");
      return res;
    }
  }

  const res = NextResponse.next();
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
