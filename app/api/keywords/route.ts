import { NextRequest, NextResponse } from "next/server";
import { getSheetData, appendRow, sheets, SPREADSHEET_ID } from "@/app/lib/sheets";

// keywords 工作表列顺序：A=id, B=keyword, C=category，D=添加日期，第一行为表头
const DATE_HEADER = /date|created|added|time|日期|时间/i;
export async function GET() {
    const rows = await getSheetData("keywords");
    const dateIdx = (rows[0] || []).findIndex(h => DATE_HEADER.test(h));
    const col = dateIdx === -1 ? 3 : dateIdx;
    const entries = rows.slice(1)
        .filter(row => row[1])
        .map(row => ({ id: String(row[0]), keyword: row[1], category: row[2] || "", created_at: row[col] || "" }));
    return NextResponse.json({ entries });
}

export async function POST(request: NextRequest) {
    const { keyword, category } = await request.json();
    const value = String(keyword || "").trim();

    if (!value) {
        return NextResponse.json({ error: "关键词不能为空" }, { status: 400 });
    }

    const rows = await getSheetData("keywords");
    // 取现有最大序号 +1；忽略之前生成的 13 位时间戳 ID
    const ids = rows.slice(1).map(r => Number(r[0])).filter(n => Number.isInteger(n) && n < 1e9);
    const id = String(Math.max(0, ...ids) + 1);

    const dateIdx = (rows[0] || []).findIndex(h => DATE_HEADER.test(h));
    const row = [id, value, category || ""];
    // 按多伦多时区记录日期 (YYYY-MM-DD)
    row[dateIdx === -1 ? 3 : dateIdx] = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
    await appendRow("keywords", Array.from(row, v => v ?? ""));
    return NextResponse.json({ success: true, id });
}

export async function DELETE(request: NextRequest) {
    const id = request.nextUrl.searchParams.get("id");
    const rows = await getSheetData("keywords");
    const rowIndex = rows.findIndex((r, i) => i > 0 && String(r[0]) === id);

    if (rowIndex === -1) {
        return NextResponse.json({ error: "关键词ID不存在" }, { status: 404 });
    }

    await sheets.spreadsheets.values.clear({
        spreadsheetId: SPREADSHEET_ID,
        range: `keywords!A${rowIndex + 1}:Z${rowIndex + 1}`,
    });
    return NextResponse.json({ success: true });
}
