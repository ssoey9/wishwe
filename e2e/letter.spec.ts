import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { anonClient } from "../lib/supabase/testing";
import { addDays, kstDate } from "../lib/wish";

async function testLogin(page: Page, nickname: string) {
  const email = `e2e-${randomUUID()}@wishwe.test`;
  const password = randomUUID();
  await page.goto("/login");
  await page.getByLabel("테스트 이메일").fill(email);
  await page.getByLabel("테스트 비밀번호").fill(password);
  await page.getByRole("button", { name: "테스트 로그인" }).click();
  await expect(page).toHaveURL("/welcome");
  await page.getByLabel("닉네임", { exact: true }).fill(nickname);
  await page.getByRole("button", { name: "내 방 만들기" }).click();
  await expect(page).toHaveURL("/");
  return { email, password };
}

test("FR-16 게스트가 편지를 쓰면 주인은 공개일 전에 편지 수만 보고, 선물 상자는 닫혀 있다", async ({ browser }) => {
  const owner = await (await browser.newContext()).newPage();
  const creds = await testLogin(owner, "편지주인");
  await owner.goto("/wish/new");
  await owner.getByLabel("이름").fill("무선 헤드폰");
  await owner.getByLabel("가격(원)").fill("200000");
  await owner.getByLabel("사진 주소").fill("https://example.com/headphone.png");
  await owner.getByLabel("공개일").fill(addDays(kstDate(new Date()), 5));
  await owner.getByRole("button", { name: "위시 등록하기" }).click();
  await expect(owner).toHaveURL(/\/w\/[0-9a-f-]{36}$/);
  const wishPath = new URL(owner.url()).pathname;
  await expect(owner.getByRole("link", { name: "응원 편지 쓰기" })).toHaveCount(0); // 주인은 쓰지 못한다

  const guest = await (await browser.newContext()).newPage();
  await guest.goto(wishPath);
  await guest.getByRole("link", { name: "응원 편지 쓰기" }).click();
  await expect(guest).toHaveURL(`${wishPath}/letter`);
  await guest.getByRole("button", { name: "별밤" }).click();
  for (const name of ["별", "하트", "달", "리본"]) await guest.getByRole("button", { name, exact: true }).click();
  await expect(guest.getByText("소품은 3개까지 붙일 수 있어요 (3/3)")).toBeVisible();
  await guest.getByLabel("편지", { exact: true }).fill("비밀 응원 문장");
  await guest.getByLabel("닉네임").fill("편지손님");
  await guest.getByRole("button", { name: "편지 보내기" }).click();
  await expect(guest).toHaveURL(wishPath);
  await guest.context().close();

  await owner.goto("/mailbox");
  await expect(owner.getByTestId("letters-sealed")).toContainText("편지 1통이 봉인돼 있어요");
  await expect(owner.getByText("비밀 응원 문장")).toHaveCount(0);
  await expect(owner.getByTestId("letter")).toHaveCount(0);

  await owner.goto(`${wishPath}/open`);
  await expect(owner.getByTestId("gift-sealed")).toBeVisible();
  await expect(owner.getByRole("button", { name: "선물 상자 열기" })).toHaveCount(0);

  // 시계 대신 공개일을 오늘로 당기면(DEC-034) 우편함에서 선물 상자로 갈 수 있다.
  const api = anonClient();
  await api.auth.signInWithPassword(creds);
  const wishId = wishPath.split("/").pop();
  expect((await api.rpc("dev_reveal_today", { p_wish: wishId })).error).toBeNull();
  await owner.goto("/mailbox");
  await expect(owner.getByText("비밀 응원 문장")).toBeVisible();
  await owner.getByRole("link", { name: "선물 상자 열기" }).click();
  await expect(owner).toHaveURL(`${wishPath}/open`);
  await expect(owner.getByTestId("gift-sealed")).toHaveCount(0);
  await owner.context().close();
});
