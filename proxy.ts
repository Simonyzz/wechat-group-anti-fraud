import { NextRequest, NextResponse } from "next/server";

// /admin 和 /api/* 默认都需要管理员登录，只有两个例外：
//   POST /api/reports          公开提交举报
//   GET  /api/blacklist/check  带 x-api-key 的模块间调用（管理员登录也可以）
// 环境变量没配置时一律拒绝访问。

function safeEqual(a: string, b: string) {
    let diff = a.length ^ b.length;
    for (let i = 0; i < b.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
}

function isAdmin(request: NextRequest) {
    const password = process.env.ADMIN_PASSWORD;
    const header = request.headers.get("authorization") || "";
    if (!password || !header.startsWith("Basic ")) return false;
    let decoded: string;
    try {
        decoded = atob(header.slice(6));
    } catch {
        return false;
    }
    return safeEqual(decoded, `admin:${password}`);
}

export function proxy(request: NextRequest) {
    const path = request.nextUrl.pathname.replace(/\/+$/, "");
    const method = request.method;

    if (path === "/api/reports" && method === "POST") return NextResponse.next();

    if (path === "/api/blacklist/check") {
        const key = process.env.MODULE_API_KEY;
        if (key && safeEqual(request.headers.get("x-api-key") || "", key)) return NextResponse.next();
    }

    if (!isAdmin(request)) {
        return new NextResponse("需要管理员登录", {
            status: 401,
            headers: { "WWW-Authenticate": 'Basic realm="GPS Admin", charset="UTF-8"' },
        });
    }

    // 浏览器会自动带上登录信息，所以拒绝来自其他网站的写操作
    const origin = request.headers.get("origin");
    if (method !== "GET" && method !== "HEAD" && origin) {
        let originHost = "";
        try {
            originHost = new URL(origin).host;
        } catch {}
        if (originHost !== request.headers.get("host")) {
            return new NextResponse("跨站请求被拒绝", { status: 403 });
        }
    }

    return NextResponse.next();
}

export const config = {
    matcher: ["/admin/:path*", "/api/:path*"],
};
