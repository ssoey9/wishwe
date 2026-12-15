// FR-09: 상품 링크에서 이름·가격·사진을 읽어 온다(og 메타, 3초 제한). 실패하면 null이고, 그때는 직접 입력한다.
// 서버가 사용자가 준 주소를 가져오므로 https만, 사설·로컬 주소는 거절한다(SSRF).
import { lookup as dnsLookup } from "node:dns/promises";
import { isIP } from "node:net";

export type ProductInfo = { title?: string; price?: number; imageUrl?: string };

type Deps = {
  fetch?: (url: string, init: { signal: AbortSignal; redirect: "manual" }) => Promise<Response>;
  lookup?: (host: string) => Promise<string[]>;
  timeoutMs?: number;
};

const MAX_BYTES = 512 * 1024;
const MAX_HOPS = 3;

function privateIPv4(ip: string) {
  const [a, b] = ip.split(".").map(Number);
  return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224;
}

/** IP 주소가 사설·로컬·예약 대역인가. IPv6는 공인 대역(2000::/3)만 통과시킨다. */
export function isPrivateIp(ip: string) {
  if (isIP(ip) === 4) return privateIPv4(ip);
  const mapped = ip.toLowerCase().match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return privateIPv4(mapped[1]);
  return !/^[23]/.test(ip);
}

/** 주소 이름만 보고 거를 수 있는 것: localhost, 점 없는 이름, 내부용 접미사, 사설 IP 글자. */
export function isBlockedHost(host: string) {
  const h = host.toLowerCase().replace(/\.$/, "");
  if (isIP(h.replace(/^\[|\]$/g, ""))) return isPrivateIp(h.replace(/^\[|\]$/g, ""));
  return !h.includes(".") || /(^|\.)(localhost|local|internal|localdomain|lan|home)$/.test(h);
}

const defaultLookup = async (host: string) => (await dnsLookup(host, { all: true })).map((a) => a.address);

async function readCapped(res: Response) {
  const reader = res.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (size < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.length;
  }
  void reader.cancel();
  return new TextDecoder().decode(Buffer.concat(chunks));
}

const decode = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

/** html에서 og 메타를 읽는다. shortcut: 정규식 파서라 속성 순서·따옴표 정도만 견딘다, 사이트가 늘면 HTML 파서로 바꾼다. */
export function parseProduct(html: string, base: string): ProductInfo {
  const meta: Record<string, string> = {};
  for (const tag of html.match(/<meta\s[^>]*>/gi) ?? []) {
    const key = tag.match(/(?:property|name)\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase();
    const content = tag.match(/content\s*=\s*["']([^"']*)["']/i)?.[1];
    if (key && content !== undefined && !(key in meta)) meta[key] = decode(content).trim();
  }
  const info: ProductInfo = {};
  const title = meta["og:title"] || html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1];
  if (title?.trim()) info.title = decode(title).trim().slice(0, 60);
  const price = Number((meta["product:price:amount"] ?? meta["og:price:amount"] ?? "").replace(/[,\s]/g, "").split(".")[0]);
  if (Number.isInteger(price) && price > 0) info.price = price;
  try {
    const image = meta["og:image"] && new URL(meta["og:image"], base);
    if (image && image.protocol === "https:") info.imageUrl = image.href;
  } catch {
    // 잘못된 사진 주소는 건너뛴다
  }
  return info;
}

/**
 * 상품 링크 정보 가져오기. 3초 안에 못 읽거나, 허용되지 않은 주소이거나, 읽을 정보가 없으면 null.
 * shortcut: DNS를 확인한 뒤 fetch가 다시 이름을 풀므로 DNS 리바인딩은 막지 못한다, 외부 호출이 늘면 IP 고정 연결로 바꾼다.
 */
export async function fetchProductInfo(rawUrl: string, deps: Deps = {}): Promise<ProductInfo | null> {
  const { fetch: doFetch = fetch, lookup = defaultLookup, timeoutMs = 3000 } = deps;
  const controller = new AbortController();
  let timeout: ReturnType<typeof setTimeout>;
  const timer = new Promise<null>((resolve) => {
    timeout = setTimeout(() => (controller.abort(), resolve(null)), timeoutMs);
  });
  const work = (async () => {
    let url = rawUrl.trim();
    for (let hop = 0; hop <= MAX_HOPS; hop++) {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:" || parsed.username || parsed.password || isBlockedHost(parsed.hostname)) return null;
      const host = parsed.hostname.replace(/^\[|\]$/g, "");
      const addresses = isIP(host) ? [host] : await lookup(host);
      if (!addresses.length || addresses.some(isPrivateIp)) return null;
      const res = await doFetch(url, { signal: controller.signal, redirect: "manual" });
      if (res.status >= 300 && res.status < 400) {
        const next = res.headers.get("location");
        if (!next) return null;
        url = new URL(next, url).href;
        continue;
      }
      if (!res.ok || !(res.headers.get("content-type") ?? "").includes("html")) return null;
      const info = parseProduct(await readCapped(res), url);
      return info.title || info.price || info.imageUrl ? info : null;
    }
    return null;
  })().catch(() => null);
  try {
    return await Promise.race([work, timer]);
  } finally {
    clearTimeout(timeout!);
    controller.abort();
  }
}
