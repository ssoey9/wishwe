import { randomUUID } from "node:crypto";
import { expect, test, type Locator, type Page } from "@playwright/test";

async function testLogin(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("테스트 이메일").fill(email);
  await page.getByLabel("테스트 비밀번호").fill(password);
  await page.getByRole("button", { name: "테스트 로그인" }).click();
}

test("FR-01 가입하면 닉네임·친구 코드·깜고·방·옷장·기본 모자가 생기고, 로그아웃 후 다시 로그인해도 그대로다", async ({
  page,
}) => {
  const email = `e2e-${randomUUID()}@wishwe.test`;
  const password = randomUUID();

  await testLogin(page, email, password);
  await expect(page).toHaveURL("/welcome");

  // 규칙에 맞지 않는 닉네임은 서버가 거절한다(브라우저 검사를 지나가는 값).
  await page.getByLabel("닉네임", { exact: true }).fill("민지!");
  await page.getByRole("button", { name: "내 방 만들기" }).click();
  await expect(page.getByText("닉네임은 한글·영문·숫자 2~10자로 적어 주세요")).toBeVisible();

  await page.getByLabel("닉네임", { exact: true }).fill("민지");
  await page.getByRole("button", { name: "내 방 만들기" }).click();
  await expect(page).toHaveURL("/");

  // T02부터 `/`는 내 방이다. 닉네임·친구 코드·깜고·방은 내 방에서, 옷장은 꾸미기 서랍에서 읽는다.
  // 지나온 화면은 가려진 채 문서에 남으므로(Cache Components) 보이는 것만 고른다.
  const seen = (testId: string) => page.getByTestId(testId).filter({ visible: true });
  const image = (locator: Locator) =>
    locator.evaluate((el) => getComputedStyle(el).backgroundImage.match(/[a-z]+_\d+\.png/)?.[0]);
  const hats = page.getByRole("button", { name: /^모자 No\.\d\d$/ });

  async function account() {
    await expect(page).toHaveURL("/");
    const home = {
      nickname: await seen("nickname").innerText(),
      friendCode: await seen("friend-code").innerText(),
      kkamgo: [await image(seen("kkamgo").locator('[data-part="face"]')), await image(seen("kkamgo").locator('[data-part="hat"]'))],
      room: await seen("room").getAttribute("data-bg"),
    };
    await page.getByRole("link", { name: "꾸미기" }).click();
    await expect(hats.first()).toBeVisible();
    const closet = {
      hats: await hats.evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-label"))),
      wearing: await page.getByRole("button", { name: /^모자 No\.\d\d$/, pressed: true }).getAttribute("aria-label"),
      locked: await page.getByRole("button", { name: /^모자 No\.\d\d 잠김$/ }).count(),
    };
    await page.getByRole("link", { name: "kkamgo" }).click();
    await expect(page).toHaveURL("/");
    return { ...home, ...closet };
  }

  const before = await account();
  expect(before).toMatchObject({
    nickname: "민지",
    kkamgo: ["face_01.png", "hat_01.png"], // 기본 표정, 기본 모자 No.01
    room: "1",
    hats: ["모자 No.01", "모자 No.02", "모자 No.03", "모자 No.04", "모자 No.05"],
    wearing: "모자 No.01",
    locked: 4,
  });
  expect(before.friendCode).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);

  // 새로고침해도 그대로다.
  await page.reload();
  expect(await account()).toEqual(before);

  await page.getByRole("button", { name: "로그아웃" }).click();
  await expect(page).toHaveURL("/login");
  await page.goto("/");
  await expect(page.getByTestId("signed-out")).toBeVisible();

  await testLogin(page, email, password);
  await expect(page).toHaveURL("/");
  expect(await account()).toEqual(before);
});

test("FR-01 게스트는 닉네임만 넣고 들어오고, 기기에 저장된 토큰으로 다시 와도 게스트다", async ({ page, context }) => {
  await page.goto("/login");
  await page.getByLabel("닉네임만 정하면 게스트로 들어와요").fill("하늘");
  await page.getByRole("button", { name: "게스트로 들어가기" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByTestId("guest").getByTestId("nickname")).toHaveText("하늘");

  const cookie = (await context.cookies()).find((c) => c.name === "wishwe_guest");
  expect(cookie?.httpOnly).toBe(true);
  expect(cookie!.expires - Date.now() / 1000).toBeGreaterThan(60 * 60 * 24 * 300);
  const token = JSON.parse(decodeURIComponent(cookie!.value)).token;
  expect(token).toMatch(/^[0-9a-f-]{36}$/);

  await page.reload();
  await expect(page.getByTestId("guest").getByTestId("nickname")).toHaveText("하늘");

  // 닉네임을 바꿔 다시 들어와도 토큰은 그대로다.
  await page.goto("/login");
  await page.getByLabel("닉네임만 정하면 게스트로 들어와요").fill("구름");
  await page.getByRole("button", { name: "게스트로 들어가기" }).click();
  await expect(page.getByTestId("guest").getByTestId("nickname")).toHaveText("구름");
  const again = (await context.cookies()).find((c) => c.name === "wishwe_guest");
  expect(JSON.parse(decodeURIComponent(again!.value)).token).toBe(token);
});

test("FR-01 게스트 닉네임이 규칙에 맞지 않으면 들어오지 못한다", async ({ page, context }) => {
  await page.goto("/login");
  await page.getByLabel("닉네임만 정하면 게스트로 들어와요").fill("하 늘");
  await page.getByRole("button", { name: "게스트로 들어가기" }).click();
  await expect(page.getByText("닉네임은 한글·영문·숫자 2~10자로 적어 주세요")).toBeVisible();
  expect((await context.cookies()).some((c) => c.name === "wishwe_guest")).toBe(false);
});

for (const [name, host] of [
  ["카카오", /kakao\.com/],
  ["구글", /accounts\.google\.com/],
] as const) {
  test(`FR-01 ${name}로 시작하기는 ${name} 인증 페이지로 이동한다`, async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: `${name}로 시작하기` }).click();
    await page.waitForURL((url) => host.test(url.hostname));
  });
}

// 3001번 서버는 ENABLE_TEST_LOGIN 없이 뜬다(playwright.config.ts).
test("FR-01 ENABLE_TEST_LOGIN이 없는 빌드의 /login에는 테스트 로그인이 보이지 않는다", async ({ page }) => {
  await page.goto("http://localhost:3001/login");
  await expect(page.getByRole("button", { name: "게스트로 들어가기" })).toBeVisible();
  await expect(page.getByTestId("test-login")).toHaveCount(0);
  await expect(page.getByLabel("테스트 이메일")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "테스트 로그인" })).toHaveCount(0);
});

test("FR-01 주 버튼 '내 방 만들기'는 화면 아래에 고정된다", async ({ page }) => {
  await testLogin(page, `e2e-${randomUUID()}@wishwe.test`, randomUUID());
  await expect(page).toHaveURL("/welcome");
  const box = await page.getByRole("button", { name: "내 방 만들기" }).boundingBox();
  const viewport = page.viewportSize()!;
  expect(viewport.height - (box!.y + box!.height)).toBeLessThanOrEqual(24);
});
