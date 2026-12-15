import { randomUUID } from "node:crypto";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { addDays, kstDate } from "../lib/wish";

const LINK = "https://qr.kakaopay.com/FAKECODE123";

async function testLogin(page: Page, nickname: string) {
  await page.goto("/login");
  await page.getByLabel("테스트 이메일").fill(`e2e-${randomUUID()}@wishwe.test`);
  await page.getByLabel("테스트 비밀번호").fill(randomUUID());
  await page.getByRole("button", { name: "테스트 로그인" }).click();
  await expect(page).toHaveURL("/welcome");
  await page.getByLabel("닉네임", { exact: true }).fill(nickname);
  await page.getByRole("button", { name: "내 방 만들기" }).click();
  await expect(page).toHaveURL("/");
}

/** 계정을 만들고 위시를 등록한 뒤 위시 주소를 돌려준다. */
async function ownerWithWish(browser: Browser, nickname: string, payLink: string) {
  const page = await (await browser.newContext()).newPage();
  await testLogin(page, nickname);
  await page.goto("/wish/new");
  await page.getByLabel("이름").fill("무선 헤드폰");
  await page.getByLabel("가격(원)").fill("200000");
  await page.getByLabel("사진 주소").fill("https://example.com/headphone.png");
  await page.getByLabel("공개일").fill(addDays(kstDate(new Date()), 5));
  await page.locator("form").evaluate((form) => form.setAttribute("novalidate", ""));
  if (payLink) await page.getByLabel("카카오페이 송금 링크 (선택)").fill(payLink);
  await page.getByRole("button", { name: "위시 등록하기" }).click();
  return page;
}

test("FR-12 허용 도메인이 아닌 송금 링크는 서버가 거절하고, 링크가 있으면 보태기가 그 링크로 연결된다", async ({ browser }) => {
  const owner = await ownerWithWish(browser, "링크주인", "https://qr.kakaopay.com.evil.test/FAKECODE123");
  await expect(owner.locator("p[role=alert]")).toContainText("카카오페이 링크");
  await expect(owner).toHaveURL("/wish/new");
  for (const bad of ["http://qr.kakaopay.com/FAKECODE123", "https://toss.me/fake", "https://qr.kakaopay.com@evil.test/FAKECODE123"]) {
    await expect(owner.getByRole("button", { name: "위시 등록하기" })).toBeEnabled();
    await owner.getByLabel("카카오페이 송금 링크 (선택)").fill(bad);
    await owner.getByRole("button", { name: "위시 등록하기" }).click();
    await expect(owner.getByLabel("카카오페이 송금 링크 (선택)")).toHaveValue(""); // 응답이 와서 폼이 비워졌다
    await expect(owner.locator("p[role=alert]")).toContainText("카카오페이 링크");
  }
  await expect(owner.getByRole("button", { name: "위시 등록하기" })).toBeEnabled();
  await owner.getByLabel("카카오페이 송금 링크 (선택)").fill(LINK);
  await owner.getByRole("button", { name: "위시 등록하기" }).click();
  await expect(owner).toHaveURL(/\/w\/[0-9a-f-]{36}$/);
  const wishPath = new URL(owner.url()).pathname;

  // 주인은 자기 위시에 보탤 수 없다
  await owner.goto(`${wishPath}/give`);
  await expect(owner.getByText("내 위시에는 보탤 수 없어요")).toBeVisible();
  await owner.context().close();

  const guest = await (await browser.newContext()).newPage();
  await guest.goto(`${wishPath}/give`);
  const link = guest.getByTestId("pay-link");
  await expect(link).toHaveAttribute("href", LINK);
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(guest.getByRole("button", { name: "보냈어요" })).toBeVisible();
  await expect(guest.getByRole("button", { name: "응원 편지 쓰기" })).toHaveCount(0);
  await guest.context().close();
});

test("FR-12 송금 링크 없는 위시에는 보태기 버튼이 없고 '응원 편지 쓰기'만 보인다", async ({ browser }) => {
  const owner = await ownerWithWish(browser, "링크없음", "");
  await expect(owner).toHaveURL(/\/w\/[0-9a-f-]{36}$/);
  const wishPath = new URL(owner.url()).pathname;
  await owner.context().close();

  const guest = await (await browser.newContext()).newPage();
  await guest.goto(`${wishPath}/give`);
  await expect(guest.getByRole("link", { name: "응원 편지 쓰기" })).toBeVisible();
  await expect(guest.getByRole("button", { name: "보냈어요" })).toHaveCount(0);
  await expect(guest.getByTestId("pay-link")).toHaveCount(0);
  await guest.context().close();
});

test("FR-02 로그인 없이 공유 링크에서 클릭 4번으로 보태고, 가입하면 그 보태기가 내 기록에 남는다", async ({ browser }) => {
  const owner = await ownerWithWish(browser, "공유주인", LINK);
  await expect(owner).toHaveURL(/\/w\/[0-9a-f-]{36}$/);
  const wishPath = new URL(owner.url()).pathname;
  await owner.context().close();

  const context = await browser.newContext();
  await context.route("https://qr.kakaopay.com/**", (route) => route.fulfill({ body: "ok", contentType: "text/html" }));
  const page = await context.newPage();
  await page.goto(wishPath);
  await expect(page.getByTestId("wish-progress")).toHaveText("모인 0%");

  // 클릭 1: 보태기
  await page.getByRole("link", { name: "보태기" }).click();
  await expect(page).toHaveURL(`${wishPath}/give`);
  await page.getByLabel("닉네임").fill("깜고손님");
  await page.getByRole("button", { name: "30,000원" }).click(); // 클릭 2
  const [popup] = await Promise.all([page.waitForEvent("popup"), page.getByTestId("pay-link").click()]); // 클릭 3
  await popup.close();
  await page.getByRole("button", { name: "보냈어요" }).click(); // 클릭 4
  await expect(page.getByTestId("give-mine")).toContainText("30,000원");
  await expect(page.getByTestId("give-progress")).toHaveText("21% 모였어요");

  // 하루 3번까지: 4번째는 거절된다(FR-30)
  for (const total of ["40,000원", "50,000원"]) {
    await page.getByRole("button", { name: "보냈어요" }).click();
    await expect(page.getByTestId("give-mine")).toContainText(total);
  }
  await page.getByRole("button", { name: "보냈어요" }).click();
  await expect(page.locator("p[role=alert]")).toContainText("하루 3번");

  // 가입하면 게스트로 보낸 기록이 내 계정으로 옮겨진다
  await testLogin(page, "가입한손님");
  await page.goto(`${wishPath}/give`);
  await expect(page.getByTestId("give-mine")).toContainText("50,000원");
  await page.context().close();
});

test("FR-08 게이지 주인의 내 방에는 괄호 합계와 참여자 수가 있고, 같은 위시를 연 손님에게는 모인 %만 있다", async ({ browser }) => {
  const owner = await ownerWithWish(browser, "게이지주인", LINK);
  await expect(owner).toHaveURL(/\/w\/[0-9a-f-]{36}$/);
  const wishPath = new URL(owner.url()).pathname;
  // 세 구간 막대: 진행률 0%이면 ink 0, 빗금 70, 노랑 30
  await expect(owner.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  await expect(owner.getByTestId("gauge-owner")).toHaveAttribute("style", /width:\s*30%/);
  await expect(owner.getByText("30%는 게이지주인이 직접")).toBeVisible();

  const context = await browser.newContext();
  await context.route("https://qr.kakaopay.com/**", (route) => route.fulfill({ body: "ok", contentType: "text/html" }));
  const guest = await context.newPage();
  await guest.goto(`${wishPath}/give`);
  await guest.getByLabel("닉네임").fill("게이지손님");
  await guest.getByRole("button", { name: "30,000원" }).click();
  const [popup] = await Promise.all([guest.waitForEvent("popup"), guest.getByTestId("pay-link").click()]);
  await popup.close();
  await guest.getByRole("button", { name: "보냈어요" }).click();
  await expect(guest.getByTestId("give-mine")).toContainText("30,000원");

  await guest.goto(wishPath);
  await expect(guest.getByTestId("wish-progress")).toHaveText("모인 21%");
  await expect(guest.getByTestId("gauge-ink")).toHaveAttribute("style", /width:\s*14\.7%/);
  await expect(guest.getByTestId("gauge-hatch")).toHaveAttribute("style", /width:\s*55\.3%/);
  await expect(guest.locator("body")).not.toContainText("명 참여");
  await expect(guest.locator("body")).not.toContainText("30,000원 ·");

  await owner.goto("/");
  await expect(owner.getByTestId("wish-progress")).toHaveText("모인 21% (30,000원) · 1명 참여");
  await owner.goto(wishPath);
  await expect(owner.getByTestId("wish-progress")).toHaveText("모인 21% (30,000원) · 1명 참여");
});
