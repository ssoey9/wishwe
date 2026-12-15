import { randomUUID } from "node:crypto";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { addDays, kstDate } from "../lib/wish";

// 주인(민지), 친구가 될 사람(하늘), 친구가 아닌 사람(바다)이 차례로 쓰는 한 줄기 시나리오다.
test.describe.configure({ mode: "serial" });

const creds = { email: `e2e-${randomUUID()}@wishwe.test`, password: randomUUID() };
let owner: Page;
let friend: Page;
let stranger: Page;
let ownerCode: string;
let roomPath: string;

async function signUp(browser: Browser, nickname: string, email = `e2e-${randomUUID()}@wishwe.test`, password = randomUUID()) {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/login");
  await page.getByLabel("테스트 이메일").fill(email);
  await page.getByLabel("테스트 비밀번호").fill(password);
  await page.getByRole("button", { name: "테스트 로그인" }).click();
  await expect(page).toHaveURL("/welcome");
  await page.getByLabel("닉네임", { exact: true }).fill(nickname);
  await page.getByRole("button", { name: "내 방 만들기" }).click();
  await expect(page).toHaveURL("/");
  return page;
}

const seen = (page: Page, testId: string) => page.getByTestId(testId).filter({ visible: true });

test.beforeAll(async ({ browser }) => {
  owner = await signUp(browser, "민지");
  friend = await signUp(browser, "하늘", creds.email, creds.password);
  stranger = await signUp(browser, "바다");
});

test.afterAll(async () => {
  for (const page of [owner, friend, stranger]) await page?.context().close();
});

test("FR-20 친구 코드로 요청하고 수락하기 전에는 피드에 서로의 소식이 없고 '친구만' 방도 닫혀 있다", async () => {
  // 주인이 위시를 올린다(피드의 첫 소식)
  await owner.goto("/wish/new");
  await owner.getByLabel("이름").fill("무선 헤드폰");
  await owner.getByLabel("가격(원)").fill("200000");
  await owner.getByLabel("사진 주소").fill("https://example.com/headphone.png");
  await owner.getByLabel("공개일").fill(addDays(kstDate(new Date()), 5));
  await owner.locator("form").evaluate((form) => form.setAttribute("novalidate", ""));
  await owner.getByRole("button", { name: "위시 등록하기" }).click();
  await expect(owner).toHaveURL(/\/w\/[0-9a-f-]{36}$/);

  await owner.goto("/friends");
  ownerCode = await seen(owner, "my-friend-code").innerText();
  expect(ownerCode).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
  await owner.goto("/");
  roomPath = new URL((await owner.getByRole("link", { name: "친구가 보는 내 방 보기" }).getAttribute("href"))!, "http://x").pathname;

  await friend.goto("/friends");
  await friend.getByLabel("친구 코드").fill("ZZZZZZ");
  await friend.getByRole("button", { name: "친구 요청" }).click();
  await expect(friend.locator("p[role=alert]")).toContainText("그 코드의 친구를 찾지 못했어요");
  await friend.getByLabel("친구 코드").fill(ownerCode.toLowerCase());
  await friend.getByRole("button", { name: "친구 요청" }).click();
  await expect(seen(friend, "friend-outgoing")).toContainText("민지");
  await expect(seen(friend, "friend-list")).toContainText("친구 0명");

  // 한쪽만 수락한 상태: 피드가 비어 있고, 방은 아직 닫혀 있다
  await friend.goto("/feed");
  await expect(seen(friend, "feed-empty")).toBeVisible();
  await friend.goto(roomPath);
  await expect(friend.getByRole("heading", { name: "친구만 볼 수 있어요" })).toBeVisible();

  // 주인에게는 받은 요청이 보인다. 아직 수락 전이라 주인 피드에도 소식이 없다.
  await owner.goto("/friends");
  await expect(seen(owner, "friend-incoming")).toContainText("하늘");
  await owner.goto("/feed");
  await expect(seen(owner, "feed-empty")).toBeVisible();
});

test("FR-06 FR-20 FR-21 서로 수락하면 '친구만' 방이 열리고 피드에 새 위시 소식이 금액 없이 나오며 카드를 누르면 그 방으로 간다", async () => {
  await owner.goto("/friends");
  await seen(owner, "friend-incoming").getByRole("button", { name: "수락" }).click();
  await expect(seen(owner, "friend-list")).toContainText("친구 1명");

  await friend.goto(roomPath);
  await expect(friend.getByRole("heading", { name: "민지의 방" })).toBeVisible();

  await friend.goto("/feed");
  const card = seen(friend, "feed-card");
  await expect(card).toHaveCount(1);
  await expect(card).toContainText("민지님이 새 위시를 올렸어요");
  await expect(card).toContainText("무선 헤드폰");
  expect(await friend.locator("main").filter({ visible: true }).innerText()).not.toMatch(/\d원|200,000|140,000/);
  await card.click();
  await expect(friend).toHaveURL(roomPath);

  // 친구가 아닌 사람에게는 여전히 닫혀 있고, 피드도 비어 있다
  await stranger.goto(roomPath);
  await expect(stranger.getByRole("heading", { name: "친구만 볼 수 있어요" })).toBeVisible();
  await stranger.goto("/feed");
  await expect(seen(stranger, "feed-empty")).toBeVisible();
});

test("FR-01 로그아웃 후 다시 로그인해도 친구가 그대로 있다", async ({ browser }) => {
  await friend.goto("/");
  await friend.getByRole("button", { name: "로그아웃" }).click();
  await expect(friend).toHaveURL("/login");
  await friend.context().close();

  friend = await (await browser.newContext()).newPage();
  await friend.goto("/login");
  await friend.getByLabel("테스트 이메일").fill(creds.email);
  await friend.getByLabel("테스트 비밀번호").fill(creds.password);
  await friend.getByRole("button", { name: "테스트 로그인" }).click();
  await expect(friend).toHaveURL("/");
  await friend.goto("/friends");
  await expect(seen(friend, "friend-row")).toHaveCount(1);
  await expect(seen(friend, "friend-row")).toContainText("민지");
});

test("FR-20 차단하면 친구 목록·피드·방에서 모두 사라지고 다시 요청할 수 없다", async () => {
  await friend.goto("/friends");
  await seen(friend, "friend-row").getByRole("button", { name: "차단" }).click();
  await expect(seen(friend, "friend-list")).toContainText("친구 0명");
  await friend.goto("/feed");
  await expect(seen(friend, "feed-empty")).toBeVisible();
  await friend.goto(roomPath);
  await expect(friend.getByRole("heading", { name: "친구만 볼 수 있어요" })).toBeVisible();

  await owner.goto("/friends");
  await expect(seen(owner, "friend-list")).toContainText("친구 0명");
  await owner.getByLabel("친구 코드").fill(await friend.goto("/friends").then(() => seen(friend, "my-friend-code").innerText()));
  await owner.getByRole("button", { name: "친구 요청" }).click();
  await expect(owner.locator("p[role=alert]")).toContainText("요청할 수 없는 사이예요");
});
