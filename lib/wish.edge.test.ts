import { describe, expect, it } from "vitest";
import { goalOf, kstDate, ownerShareOf, validateWish } from "./wish";
import { fetchProductInfo, isBlockedHost, isPrivateIp, parseProduct } from "./product-link";

const good = { title: "헤드폰", price: 200000, imageUrl: "https://example.com/a.png", productUrl: "", revealAt: "2026-01-20" };

describe("unit_tester 경계 (FR-07, FR-08, FR-09)", () => {
  it("FR-08 70% 목표는 올림 경계에서 정확하다", () => {
    // 가격 x0.7 기준 기대값(SPEC 올림): 14,286 -> 10,000.2 -> 11,000 / 14,285 -> 9,999.5 -> 10,000
    expect(goalOf(14285)).toBe(10000);
    expect(goalOf(14286)).toBe(11000);
    expect(goalOf(98000)).toBe(69000); // 68,600 -> 69,000
    expect(goalOf(140000)).toBe(98000);
    expect(goalOf(10000) + ownerShareOf(10000)).toBe(10000);
    for (const p of [10000, 12900, 99999, 1999999, 2000000]) {
      expect(goalOf(p) % 1000).toBe(0);
      expect(goalOf(p)).toBeGreaterThanOrEqual(p * 0.7 - 1e-6);
      expect(goalOf(p)).toBeLessThan(p * 0.7 + 1000);
    }
  });

  it("FR-07 가격 경계: 9,999 거절 / 10,000 통과 / 2,000,000 통과 / 2,000,001 거절", () => {
    const now = new Date("2026-01-10T00:00:00Z");
    const r = (price: number) => validateWish({ ...good, price }, now).ok;
    expect([r(9999), r(10000), r(2000000), r(2000001)]).toEqual([false, true, true, false]);
    expect(validateWish({ ...good, price: Infinity }, now).ok).toBe(false);
    expect(validateWish({ ...good, price: NaN }, now).ok).toBe(false);
    expect(validateWish({ ...good, price: true }, now).ok).toBe(false);
  });

  it("FR-07 공개일 기준은 서울 자정이다(14:59:59Z와 15:00:00Z)", () => {
    const before = new Date("2026-01-10T14:59:59Z"); // 서울 1/10 23:59:59
    const after = new Date("2026-01-10T15:00:00Z"); // 서울 1/11 00:00:00
    expect(kstDate(before)).toBe("2026-01-10");
    expect(kstDate(after)).toBe("2026-01-11");
    expect(validateWish({ ...good, revealAt: "2026-01-11" }, before).ok).toBe(true);
    expect(validateWish({ ...good, revealAt: "2026-01-11" }, after).ok).toBe(false);
    expect(validateWish({ ...good, revealAt: "2026-03-11" }, before).ok).toBe(true); // +60
    expect(validateWish({ ...good, revealAt: "2026-03-12" }, before).ok).toBe(false); // +61
  });

  it("FR-07 사진·링크 중 하나가 http면 다른 쪽이 https여도 거절한다", () => {
    const now = new Date("2026-01-10T00:00:00Z");
    expect(validateWish({ ...good, imageUrl: "https://a.com/x.png", productUrl: "http://a.com" }, now).ok).toBe(false);
  });

  it("FR-09 사설·로컬 주소는 가져오기 전에 거절한다(SSRF)", async () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "192.168.0.1", "172.16.0.1", "169.254.169.254", "0.0.0.0", "100.64.0.1", "::1", "fe80::1", "fc00::1", "::ffff:127.0.0.1"]) {
      expect(isPrivateIp(ip), ip).toBe(true);
    }
    expect(isPrivateIp("8.8.8.8")).toBe(false);
    expect(isPrivateIp("172.32.0.1")).toBe(false);
    for (const h of ["localhost", "intranet", "a.local", "[::1]", "127.0.0.1"]) expect(isBlockedHost(h), h).toBe(true);
    let called = false;
    const fetch = async () => ((called = true), new Response("<title>x</title>", { headers: { "content-type": "text/html" } }));
    for (const url of ["http://example.com", "https://localhost/a", "https://127.0.0.1/", "https://user:pw@example.com/", "https://[::1]/"]) {
      expect(await fetchProductInfo(url, { fetch, lookup: async () => ["93.184.216.34"] }), url).toBeNull();
    }
    expect(called).toBe(false);
    // 공개 이름이 사설 IP로 풀리면 거절
    expect(await fetchProductInfo("https://evil.example.com/", { fetch, lookup: async () => ["10.0.0.5"] })).toBeNull();
    expect(called).toBe(false);
  });

  it("FR-09 리다이렉트로 사설 주소에 가면 거절하고, 무한 리다이렉트도 끝난다", async () => {
    const lookup = async (h: string) => (h === "inner.example.com" ? ["10.0.0.1"] : ["93.184.216.34"]);
    const seen: string[] = [];
    const redirect = async (url: string) => {
      seen.push(url);
      return new Response(null, { status: 302, headers: { location: "https://inner.example.com/" } });
    };
    expect(await fetchProductInfo("https://ok.example.com/", { fetch: redirect, lookup })).toBeNull();
    expect(seen).toEqual(["https://ok.example.com/"]);
    let n = 0;
    const loop = async () => (n++, new Response(null, { status: 302, headers: { location: "https://ok.example.com/" } }));
    expect(await fetchProductInfo("https://ok.example.com/", { fetch: loop, lookup })).toBeNull();
    expect(n).toBeLessThanOrEqual(4);
  });

  it("FR-09 3초(주입한 제한) 안에 응답이 없으면 null이다", async () => {
    const hang = (_u: string, init: { signal: AbortSignal }) => new Promise<Response>((_, rej) => init.signal.addEventListener("abort", () => rej(new Error("abort"))));
    const t = Date.now();
    expect(await fetchProductInfo("https://ok.example.com/", { fetch: hang, lookup: async () => ["93.184.216.34"], timeoutMs: 50 })).toBeNull();
    expect(Date.now() - t).toBeLessThan(1000);
  });

  it("FR-09 og 메타를 읽고 http 사진은 버린다", () => {
    const html = `<meta property="og:title" content="A &amp; B"><meta content="12,900" property="product:price:amount"><meta property="og:image" content="http://x.com/i.png">`;
    expect(parseProduct(html, "https://x.com/p")).toEqual({ title: "A & B", price: 12900 });
    expect(parseProduct(`<meta property="og:image" content="/i.png">`, "https://x.com/p").imageUrl).toBe("https://x.com/i.png");
    expect(parseProduct("<html></html>", "https://x.com")).toEqual({});
  });
});
