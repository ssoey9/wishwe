import { randomUUID } from "node:crypto";
import { expect, test, type Browser } from "@playwright/test";
import { addDays, kstDate } from "../lib/wish";

// 각 테스트가 자기 계정을 만들어 혼자서도 돈다(-g "FR-10").
async function signUp(browser: Browser, nickname: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/login");
  await page.getByLabel("테스트 이메일").fill(`e2e-${randomUUID()}@wishwe.test`);
  await page.getByLabel("테스트 비밀번호").fill(randomUUID());
  await page.getByRole("button", { name: "테스트 로그인" }).click();
  await expect(page).toHaveURL("/welcome");
  await page.getByLabel("닉네임", { exact: true }).fill(nickname);
  await page.getByRole("button", { name: "내 방 만들기" }).click();
  await expect(page).toHaveURL("/");
  return page;
}

test("FR-07 FR-08 FR-09 링크 가져오기가 실패해도 직접 입력으로 위시를 등록하고 목표가 미리 보인다", async ({ browser }) => {
  const page = await signUp(browser, "위시주인");
  await page.getByRole("link", { name: "위시 등록하기" }).click();
  await expect(page).toHaveURL("/wish/new");

  // 사설 주소는 가져오지 않고, 직접 입력으로 이어 간다
  await page.getByLabel("상품 링크").fill("https://127.0.0.1/item");
  await page.getByRole("button", { name: "가져오기" }).click();
  await expect(page.getByRole("status")).toContainText("직접 입력해 주세요");

  await page.getByLabel("이름").fill("무선 헤드폰");
  await page.getByLabel("가격(원)").fill("200000");
  await expect(page.getByTestId("goal-preview")).toContainText("140,000원");
  await expect(page.getByTestId("goal-preview")).toContainText("60,000원");
  await page.getByLabel("사진 주소").fill("https://example.com/headphone.png");
  await page.getByLabel("공개일").fill(addDays(kstDate(new Date()), 5));
  await page.getByRole("button", { name: "위시 등록하기" }).click();
  await expect(page).toHaveURL(/\/w\/[0-9a-f-]{36}$/);
  await page.context().close();
});

test("FR-07 서버는 가격 없이 보낸 위시를 거절한다", async ({ browser }) => {
  const page = await signUp(browser, "가격없음");
  await page.goto("/wish/new");
  await page.getByLabel("이름").fill("여행 자금");
  await page.getByLabel("사진 주소").fill("https://example.com/a.png");
  await page.getByLabel("공개일").fill(addDays(kstDate(new Date()), 5));
  // 브라우저 검사를 끄고 서버에 그대로 보낸다
  await page.locator("form").evaluate((form) => form.setAttribute("novalidate", ""));
  await page.getByRole("button", { name: "위시 등록하기" }).click();
  await expect(page.getByText("가격은 10,000원부터 2,000,000원까지예요")).toBeVisible();
  await expect(page.getByLabel("공개일")).not.toHaveValue(""); // 오류가 나도 입력은 남는다
  await expect(page).toHaveURL("/wish/new");
  await page.context().close();
});

test("FR-10 FR-06 공유 링크로 들어오면 로그인하지 않아도 그 위시 카드가 걸린 방이 열리고, 같은 사람의 방 주소는 닫혀 있다", async ({ browser }) => {
  const owner = await signUp(browser, "위시주인");
  const ownerPath = new URL((await owner.getByRole("link", { name: "친구가 보는 내 방 보기" }).getAttribute("href"))!, "http://x").pathname;
  await owner.goto("/wish/new");
  await owner.getByLabel("이름").fill("무선 헤드폰");
  await owner.getByLabel("가격(원)").fill("200000");
  await owner.getByLabel("사진 주소").fill("https://example.com/headphone.png");
  await owner.getByLabel("공개일").fill(addDays(kstDate(new Date()), 5));
  await owner.getByRole("button", { name: "위시 등록하기" }).click();
  await expect(owner).toHaveURL(/\/w\/[0-9a-f-]{36}$/);
  const wishPath = new URL(owner.url()).pathname;
  await owner.context().close();

  const page = await (await browser.newContext()).newPage(); // 로그인하지 않은 손님
  await page.goto(wishPath);
  const room = page.getByTestId("room").filter({ visible: true });
  await expect(room).toBeVisible();
  await expect(page.getByRole("heading", { name: "위시주인의 위시" })).toBeVisible();
  await expect(page.getByTestId("kkamgo").filter({ visible: true })).toBeVisible();
  const card = page.getByTestId("wish-card");
  await expect(card.getByTestId("wish-title")).toHaveText("무선 헤드폰");
  await expect(card.getByTestId("wish-price")).toHaveText("200,000원");
  await expect(card.getByTestId("wish-goal")).toHaveText("140,000원");
  await expect(card.getByTestId("wish-owner-share")).toHaveText("60,000원");
  await expect(card.getByRole("progressbar")).toBeVisible();
  // 개별 금액·친구 코드는 어디에도 없다
  await expect(page.getByTestId("friend-code")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "친구에게 공유하기" })).toBeVisible();

  // 기본 공개 범위는 '친구만': 방 주소로는 닫혀 있다
  await page.goto(ownerPath);
  await expect(page.getByTestId("room-closed")).toContainText("친구만 볼 수 있어요");
  await expect(page.getByTestId("wish-card")).toHaveCount(0);

  await page.goto("/w/00000000-0000-4000-8000-000000000000");
  await expect(page.getByTestId("wish-missing")).toBeVisible();
  await page.context().close();
});

test("FR-12 송금 링크 코드가 12자를 넘으면 경고가 뜨지만 등록은 되고, 보태기 화면에 금액 안내가 보인다", async ({ browser }) => {
  const page = await signUp(browser, "경고주인");
  await page.goto("/wish/new");
  const pay = page.getByLabel("카카오페이 송금 링크 (선택)");
  await expect(page.getByText("받을 금액은 비워 두고 복사해 주세요")).toBeVisible();
  const warning = page.getByTestId("pay-link-warning");
  await pay.fill("https://qr.kakaopay.com/FAKECODE1");
  await expect(warning).toHaveCount(0);
  await pay.fill("https://qr.kakaopay.com/FAKECODE1234"); // 12자 경계
  await expect(warning).toHaveCount(0);
  await pay.fill("https://qr.kakaopay.com/FAKECODE12345678");
  await expect(warning).toHaveText("금액이 들어간 링크일 수 있어요. 받을 금액을 비우고 다시 복사해 주세요");
  // 375x667에서 맨 아래까지 스크롤해도 고정 버튼이 안내·경고를 가리지 않는다
  await page.setViewportSize({ width: 375, height: 667 });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const btn = await page.getByRole("button", { name: "위시 등록하기" }).boundingBox();
  const warnBox = await warning.boundingBox();
  const guide = await page.getByText("받을 금액은 비워 두고 복사해 주세요").boundingBox();
  expect(warnBox!.y + warnBox!.height).toBeLessThanOrEqual(btn!.y);
  expect(guide!.y + guide!.height).toBeLessThanOrEqual(btn!.y);

  await page.getByLabel("이름").fill("경고 위시");
  await page.getByLabel("가격(원)").fill("100000");
  await page.getByLabel("사진 주소").fill("https://example.com/a.png");
  await page.getByLabel("공개일").fill(addDays(kstDate(new Date()), 5));
  await page.getByRole("button", { name: "위시 등록하기" }).click();
  await expect(page).toHaveURL(/\/w\/[0-9a-f-]{36}$/);
  const wishPath = new URL(page.url()).pathname;
  await page.context().close();

  const guest = await (await browser.newContext()).newPage();
  await guest.goto(`${wishPath}/give`);
  await expect(guest.getByText("카카오페이에서 방금 정한 금액과 같은 금액을 입력해 주세요")).toBeVisible();
  await guest.context().close();
});
