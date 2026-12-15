import { describe, expect, it, vi } from "vitest";
import { fetchProductInfo, isBlockedHost, isPrivateIp, parseProduct } from "./product-link";

const html = `<html><head><title>fallback</title>
<meta property="og:title" content="무선 헤드폰 &amp; 케이스">
<meta property="og:image" content="/img/a.png">
<meta property="product:price:amount" content="199,000">
</head></html>`;
const page = (body = html, init: ResponseInit = { headers: { "content-type": "text/html; charset=utf-8" } }) => new Response(body, init);
const publicDns = async () => ["93.184.216.34"];

describe("상품 링크 정보 가져오기 (FR-09)", () => {
  it("FR-09 og:title·og:image·가격 메타를 읽는다", async () => {
    const doFetch = vi.fn(async () => page());
    const info = await fetchProductInfo("https://shop.example.com/p/1", { fetch: doFetch, lookup: publicDns });
    expect(info).toEqual({ title: "무선 헤드폰 & 케이스", price: 199000, imageUrl: "https://shop.example.com/img/a.png" });
  });

  it("FR-09 가져오기에 실패하면(오류·4xx·HTML 아님·정보 없음) null이라 직접 입력으로 이어 간다", async () => {
    const cases: Array<() => Promise<Response>> = [
      async () => { throw new Error("network"); },
      async () => page("no", { status: 404, headers: { "content-type": "text/html" } }),
      async () => page("{}", { headers: { "content-type": "application/json" } }),
      async () => page("<html><body>nothing</body></html>"),
    ];
    for (const doFetch of cases) {
      expect(await fetchProductInfo("https://shop.example.com/p/1", { fetch: doFetch, lookup: publicDns })).toBeNull();
    }
    expect(await fetchProductInfo("not a url", { fetch: vi.fn(), lookup: publicDns })).toBeNull();
  });

  it("FR-09 3초(주입한 제한)가 지나면 기다리지 않고 null이다", async () => {
    const hang = (_: string, init: { signal: AbortSignal }) => new Promise<Response>((_, reject) => init.signal.addEventListener("abort", () => reject(new Error("aborted"))));
    const started = Date.now();
    expect(await fetchProductInfo("https://slow.example.com/", { fetch: hang, lookup: publicDns, timeoutMs: 50 })).toBeNull();
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it("FR-09 https가 아니거나 사설·로컬 주소는 가져오지 않는다(SSRF)", async () => {
    const doFetch = vi.fn(async () => page());
    for (const url of [
      "http://shop.example.com/", "https://localhost/", "https://127.0.0.1/", "https://10.0.0.5/", "https://192.168.0.1/",
      "https://169.254.169.254/latest/meta-data", "https://[::1]/", "https://intranet/", "https://db.internal/", "https://user:pw@shop.example.com/",
    ]) {
      expect(await fetchProductInfo(url, { fetch: doFetch, lookup: publicDns }), url).toBeNull();
    }
    // 이름은 공개 주소처럼 보여도 DNS가 사설 주소를 가리키면 거절한다
    expect(await fetchProductInfo("https://evil.example.com/", { fetch: doFetch, lookup: async () => ["10.0.0.1"] })).toBeNull();
    expect(doFetch).not.toHaveBeenCalled();
  });

  it("FR-09 리다이렉트로 사설 주소에 가도 거절하고, 공개 주소로의 이동은 따라간다", async () => {
    const toPrivate = vi.fn(async () => new Response(null, { status: 302, headers: { location: "https://169.254.169.254/" } }));
    expect(await fetchProductInfo("https://shop.example.com/", { fetch: toPrivate, lookup: publicDns })).toBeNull();
    expect(toPrivate).toHaveBeenCalledTimes(1);

    const urls: string[] = [];
    const hop = async (url: string) => {
      urls.push(url);
      return urls.length === 1 ? new Response(null, { status: 301, headers: { location: "/p/2" } }) : page();
    };
    expect((await fetchProductInfo("https://shop.example.com/p/1", { fetch: hop, lookup: publicDns }))?.price).toBe(199000);
    expect(urls).toEqual(["https://shop.example.com/p/1", "https://shop.example.com/p/2"]);
  });

  it("FR-09 주소와 메타 파서의 경계: 사설 대역, 공인 IPv6, 메타가 없는 사진 주소", () => {
    expect(["10.1.1.1", "172.16.0.1", "172.31.255.1", "100.64.0.1", "0.0.0.0", "::ffff:127.0.0.1", "fe80::1", "fc00::1"].every(isPrivateIp)).toBe(true);
    expect(["8.8.8.8", "172.32.0.1", "2606:4700::1111"].some(isPrivateIp)).toBe(false);
    expect(isBlockedHost("shop.example.com")).toBe(false);
    expect(parseProduct('<meta property="og:image" content="http://x.com/a.png">', "https://x.com").imageUrl).toBeUndefined();
  });
});
