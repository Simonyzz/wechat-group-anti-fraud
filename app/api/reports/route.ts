import { NextRequest, NextResponse } from "next/server";
import { appendRow, getSheetData } from "@/app/lib/sheets";
import { isRateLimited } from "@/app/lib/rateLimit";

const LIMITS = {
    target_wxid: 100,
    target_nickname: 100,
    target_email: 200,
    description: 3000,
    reporter_name: 100,
    reporter_email: 200,
} as const;

export async function POST(request: NextRequest) {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
    if (isRateLimited(ip)) {
        return NextResponse.json({ error: "提交太频繁，请稍后再试" }, { status: 429 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
        return NextResponse.json({ error: "请求格式错误" }, { status: 400 });
    }

    for (const [field, max] of Object.entries(LIMITS)) {
        const value = body[field];
        if (value != null && (typeof value !== "string" || value.length > max)) {
            return NextResponse.json({ error: `字段 ${field} 格式错误或过长` }, { status: 400 });
        }
    }
    const { target_wxid, target_nickname, target_email, description, reporter_name, reporter_email } = body;

    if (!target_wxid && !target_nickname && !target_email) {
        return NextResponse.json({ error: "请至少提供被举报人的微信号、昵称或邮箱" }, { status: 400 });
    }

    const rows = await getSheetData("reports");
    const newID = String(rows.length); 

    await appendRow("reports", [
        newID,
        target_wxid || "",
        target_nickname || "",
        target_email || "",
        description || "",
        reporter_name || "",
        reporter_email || "",
        new Date().toISOString().split("T")[0], // 仅保留日期部分
        "pending"
    ]);

    return NextResponse.json({ success: true, reportId: newID });
}

export async function GET() {
    try {
        const rows = await getSheetData("reports");
        const headers = rows[0] || [];
        const entries = rows.slice(1).map(row => {
            const entry: Record<string, string> = {};
            headers.forEach((header, idx) => {
                entry[header] = row[idx] || "";
            });
            return entry;
        });
        return NextResponse.json({ entries });
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error("Failed to fetch reports:", error);
        return NextResponse.json({ entries: [], error: message }, { status: 500 });
    }
}