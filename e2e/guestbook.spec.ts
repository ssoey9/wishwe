import { randomUUID } from "node:crypto";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { addDays, kstDate } from "../lib/wish";

// 방 주인과 손님 두 사람이 차례로 쓰는 한 줄기 시나리오다. 방은 '링크가 있는 사람'으로 열어 둔다.
test.describe.configure({ mode: "serial" });

let owner: Page;
let visitor: Page;
let roomPath: string;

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

const seen = (page: Page, testId: string) => page.getByTestId(testId).filter({ visible: true });

test.beforeAll(async ({ browser }) => {
  owner = await signUp(browser, "방명주인");
  await owner.getByRole("button", { name: "링크가 있는 사람" }).click();
  await expect(owner.getByRole("button", { name: "링크가 있는 사람" })).toHaveAttribute("aria-pressed", "true");
  await owner.goto("/wish/new");
  await owner.getByLabel("이름").fill("무선 헤드폰");
  await owner.getByLabel("가격(원)").fill("200000");
  await owner.getByLabel("사진 주소").fill("https://example.com/headphone.png");
  await owner.getByLabel("공개일").fill(addDays(kstDate(new Date()), 5));
  await owner.getByRole("button", { name: "위시 등록하기" }).click();
  await expect(owner).toHaveURL(/\/w\/[0-9a-f-]{36}$/);
  await owner.goto("/");
  roomPath = (await owner.getByRole("link", { name: "친구가 보는 내 방 보기" }).getAttribute("href"))!;
  visitor = await signUp(browser, "방명손님");
});

test("FR-29 금지어가 든 방명록은 저장되지 않고 수정 안내가 나온다", async () => {
  await visitor.goto(roomPath);
  await visitor.getByLabel("한마디").fill("씨발 뭐야");
  await visitor.getByRole("button", { name: "남기기" }).click();
  await expect(visitor.getByText("다른 말로 고쳐 주세요")).toBeVisible();
  await expect(seen(visitor, "guestbook-entry")).toHaveCount(0);
});

test("FR-22 방명록을 남기면 주인 방 보드에 바로 보이고, 주인이 숨기면 사라진다", async () => {
  await visitor.goto(roomPath);
  await visitor.getByRole("button", { name: "하트" }).click();
  await visitor.getByLabel("한마디").fill("놀러 왔어요");
  await visitor.getByRole("button", { name: "남기기" }).click();
  await expect(seen(visitor, "guestbook-entry")).toContainText("놀러 왔어요");

  await owner.goto("/");
  await expect(seen(owner, "guestbook-entry")).toContainText("방명손님 놀러 왔어요");
  await seen(owner, "guestbook-entry").getByRole("button", { name: "숨기기" }).click();
  await expect(seen(owner, "guestbook-entry")).toHaveCount(0);
});

test("FR-23 리액션을 두 번 눌러도 수는 1만 오르고, 주인은 누를 수 없다", async () => {
  await visitor.goto(roomPath);
  const cheer = () => seen(visitor, "reactions").getByRole("button", { name: /응원해/ });
  await cheer().click();
  await expect(seen(visitor, "reaction-cheer")).toHaveText("1");
  await cheer().click();
  await expect(cheer()).toHaveAttribute("aria-pressed", "true");
  await expect(seen(visitor, "reaction-cheer")).toHaveText("1");

  await owner.goto("/");
  await expect(seen(owner, "reaction-cheer")).toHaveText("1");
  await expect(seen(owner, "reactions").getByRole("button", { name: /응원해/ })).toBeDisabled();
});
