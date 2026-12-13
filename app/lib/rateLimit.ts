// 基本防刷：记录在内存里，服务重启或多实例时不共享，只能挡住简单的连续提交
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 10; // 校园网可能很多人共用一个 IP，不要设得太低
const hits = new Map<string, number[]>();

export function isRateLimited(key: string) {
    const now = Date.now();
    const recent = (hits.get(key) || []).filter(t => now - t < WINDOW_MS);
    if (recent.length >= MAX_PER_WINDOW) return true;
    recent.push(now);
    if (hits.size > 5000) hits.clear();
    hits.set(key, recent);
    return false;
}
