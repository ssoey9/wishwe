import { randomUUID } from "node:crypto";
import { expect, test, type Browser, type Page } from "@playwright/test";

// 방 주인과 손님(친구가 아닌 계정) 두 사람이 차례로 쓰는 한 줄기 시나리오다. 계정은 두 개만 만든다.
test.describe.configure({ mode: "serial" });

let owner: Page;
let visitor: Page;
let roomUrl: string;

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

// 지나온 화면은 가려진 채 문서에 남는다(Cache Components). 보이는 것만 고른다.
const seen = (page: Page, testId: string) => page.getByTestId(testId).filter({ visible: true });
const room = (page: Page) => seen(page, "room");
const kkamgo = (page: Page) => seen(page, "kkamgo");
const hat = (page: Page) => kkamgo(page).locator('[data-part="hat"]');
const face = (page: Page) => kkamgo(page).locator('[data-part="face"]');

/** 방의 모습: 배경·조명, 모자, 표정, 자세. */
async function look(page: Page) {
  const image = (value: string) => value.match(/[a-z]+_\d+\.png/)?.[0];
  return {
    bg: await room(page).getAttribute("data-bg"),
    hat: image(await hat(page).evaluate((el) => getComputedStyle(el).backgroundImage)),
    face: image(await face(page).evaluate((el) => getComputedStyle(el).backgroundImage)),
    frame: await kkamgo(page).getAttribute("data-frame"),
  };
}

test.beforeAll(async ({ browser }) => {
  owner = await signUp(browser, "민지");
});

test.afterAll(async () => {
  await owner?.context().close();
  await visitor?.context().close();
});

test("FR-03 홈은 스포트라이트 방 하나이고 새로고침해도 그대로다", async () => {
  const stage = room(owner).locator(".room-stage");
  for (const reloaded of [false, true]) {
    if (reloaded) await owner.reload();
    await expect(room(owner)).toHaveAttribute("data-bg", "1");
    // 기본 배경은 시안의 하늘빛: 벽 #d1dbe8, 바닥 #c4cddd, 고인 빛 #fbf1d4 (DEC-014)
    await expect(stage).toHaveCSS("background-image", /rgb\(209, 219, 232\).*rgb\(196, 205, 221\)/);
    await expect(room(owner)).toHaveCSS("background-color", "rgb(196, 205, 221)");
    await expect(stage.locator(".room-beam")).toBeVisible();
    await expect(stage.locator(".room-spot")).toHaveCSS("background-image", /rgb\(251, 241, 212\)/);
    for (const prop of ["tree_01", "mailbox_01", "board_01"]) {
      await expect(stage.locator(`[style*="${prop}.png"]`)).toBeVisible();
    }
    await expect(kkamgo(owner)).toBeVisible();
    await expect(hat(owner)).toHaveCSS("background-image", /hat_01\.png/);
    await expect(face(owner)).toHaveCSS("background-image", /face_01\.png/);
    await expect(seen(owner, "nickname")).toHaveText("민지");
  }
  // 그림 파일이 실제로 있다.
  for (const file of ["kkamgo/body_01.png", "kkamgo/face_01.png", "hat/hat_01.png", "room/tree_01.png"]) {
    expect((await owner.request.get(`/assets/${file}`)).status(), file).toBe(200);
  }
});

test("FR-03 방 아래의 카드는 좌우 20px 안쪽에 놓인다", async () => {
  const card = await seen(owner, "profile").boundingBox();
  const viewport = owner.viewportSize()!;
  expect(card!.x).toBe(20);
  expect(viewport.width - (card!.x + card!.width)).toBe(20);
});

test("FR-04 깜고는 스스로 움직인다: 걷다가 7초쯤 바라보고 18초쯤 앉아 존다", async () => {
  await owner.clock.install();
  await owner.reload();
  await expect(kkamgo(owner)).toHaveAttribute("data-state", "walk");
  const startLeft = (await kkamgo(owner).boundingBox())!.x;

  await owner.clock.runFor(3000);
  await expect(kkamgo(owner)).toHaveAttribute("data-state", "walk");
  await expect.poll(async () => (await kkamgo(owner).boundingBox())!.x).toBeGreaterThan(startLeft + 20);

  await owner.clock.runFor(4000); // t ≈ 7초
  await expect(kkamgo(owner)).toHaveAttribute("data-state", "look");
  await expect(kkamgo(owner)).toHaveAttribute("data-frame", "stand");
  await expect(owner.getByRole("img", { name: "깜고 · 바라보기" })).toBeVisible();

  await owner.clock.runFor(11000); // t ≈ 18초
  await expect(kkamgo(owner)).toHaveAttribute("data-state", "doze");
  await expect(kkamgo(owner)).toHaveAttribute("data-frame", "sit");
  await expect(owner.getByRole("img", { name: "깜고 · 졸기" })).toBeVisible();
  await expect(kkamgo(owner).getByTestId("zzz")).toBeVisible();

  await owner.clock.runFor(5000); // 22초 주기가 다시 시작한다
  await expect(kkamgo(owner)).toHaveAttribute("data-state", "walk");
});

test("FR-04 prefers-reduced-motion이면 깜고는 정지 이미지다", async () => {
  await owner.emulateMedia({ reducedMotion: "reduce" });
  await owner.reload();
  await expect(kkamgo(owner)).toHaveAttribute("data-state", "still");
  const before = await kkamgo(owner).boundingBox();
  for (const ms of [7000, 11000]) {
    await owner.clock.runFor(ms);
    await expect(kkamgo(owner)).toHaveAttribute("data-state", "still");
    await expect(kkamgo(owner)).toHaveAttribute("data-frame", "stand");
    await expect(owner.getByRole("img", { name: "깜고", exact: true })).toBeVisible();
    await expect(kkamgo(owner).getByTestId("zzz")).toHaveCount(0);
    expect(await kkamgo(owner).boundingBox()).toEqual(before);
  }
  await owner.emulateMedia({ reducedMotion: "no-preference" });
  await expect(kkamgo(owner)).toHaveAttribute("data-state", /walk|look|hop|doze/);
});

test("FR-05 서랍에서 모자를 고르면 저장 전에도 무대의 깜고가 그 모자를 쓰고, 되돌릴 수 있다", async () => {
  await owner.getByRole("link", { name: "꾸미기" }).click();
  await expect(owner).toHaveURL("/closet");
  await expect(owner.getByRole("tab")).toHaveText(["모자", "위시 아이템", "배경·조명", "포즈"]);
  await expect(owner.getByRole("tab", { name: "모자" })).toHaveAttribute("aria-selected", "true");

  // 모자 9종: No.01~05는 고를 수 있고 No.06~09는 잠겨 있다. 지금 쓴 모자는 No.01.
  await expect(owner.getByRole("button", { name: /^모자 No\.\d\d$/ })).toHaveCount(5);
  await expect(owner.getByRole("button", { name: /^모자 No\.\d\d 잠김$/ })).toHaveCount(4);
  await expect(owner.getByRole("button", { name: "모자 No.06 잠김" })).toBeDisabled();
  await expect(owner.getByRole("button", { name: "모자 No.01" })).toHaveAttribute("aria-pressed", "true");
  await expect(hat(owner)).toHaveCSS("background-image", /hat_01\.png/);

  await owner.getByRole("button", { name: "모자 No.03" }).click();
  await expect(hat(owner)).toHaveCSS("background-image", /hat_03\.png/);
  await expect(owner.getByRole("button", { name: "모자 No.03" })).toHaveAttribute("aria-pressed", "true");

  // 아직 저장하지 않았다: 다른 탭에서 연 내 방은 그대로 No.01이다.
  const second = await owner.context().newPage();
  await second.goto("/");
  await expect(hat(second)).toHaveCSS("background-image", /hat_01\.png/);
  await second.close();

  await owner.getByRole("button", { name: "되돌리기" }).click();
  await expect(hat(owner)).toHaveCSS("background-image", /hat_01\.png/);
  await expect(owner.getByRole("button", { name: "되돌리기" })).toBeDisabled();
});

test("FR-05 배경·조명과 포즈도 바로 미리보기되고, 저장하면 내 방이 바뀌어 새로고침해도 그대로다", async () => {
  await owner.getByRole("button", { name: "모자 No.03" }).click();
  await owner.getByRole("tab", { name: "배경·조명" }).click();
  await expect(owner.getByRole("tabpanel").getByRole("button")).toHaveText(["하늘빛", "밤", "분홍", "초록"]);
  await owner.getByRole("button", { name: "밤" }).click();
  await expect(room(owner)).toHaveAttribute("data-bg", "2");
  await expect(room(owner).locator(".room-stage")).toHaveCSS("background-image", /rgb\(55, 65, 98\).*rgb\(88, 97, 128\)/);

  await owner.getByRole("tab", { name: "포즈" }).click();
  await expect(owner.getByRole("tabpanel").getByRole("button")).toHaveText(["산책", "서기", "앉기"]);
  await owner.getByRole("button", { name: "앉기" }).click();
  await expect(kkamgo(owner)).toHaveAttribute("data-frame", "sit");

  await owner.getByRole("tab", { name: "위시 아이템" }).click();
  await expect(owner.getByText("위시가 이뤄지면 그 선물이 깜고 아이템이 돼요")).toBeVisible();

  const preview = await look(owner);
  expect(preview).toEqual({ bg: "2", hat: "hat_03.png", face: "face_01.png", frame: "sit" });

  await owner.getByRole("button", { name: "저장" }).click();
  await expect(owner).toHaveURL("/");
  await expect(room(owner)).toHaveAttribute("data-bg", "2");
  expect(await look(owner)).toEqual(preview);
  await owner.reload();
  await expect(room(owner)).toHaveAttribute("data-bg", "2");
  expect(await look(owner)).toEqual(preview);

  // 서랍을 다시 열면 저장된 모습과 첫 탭에서 시작한다.
  await owner.getByRole("link", { name: "꾸미기" }).click();
  await expect(owner.getByRole("tab", { name: "모자" })).toHaveAttribute("aria-selected", "true");
  await expect(owner.getByRole("button", { name: "모자 No.03" })).toHaveAttribute("aria-pressed", "true");
  await expect(owner.getByRole("button", { name: "되돌리기" })).toBeDisabled();
  await owner.getByRole("link", { name: "kkamgo" }).click();
  await expect(owner).toHaveURL("/");
});

test("FR-25 표정 5종을 바꾸면 내 얼굴이 바로 바뀌고 새로고침해도 그대로다", async () => {
  await owner.getByRole("link", { name: "표정 바꾸기" }).click();
  await expect(owner).toHaveURL("/friends");
  await expect(owner.getByRole("heading", { name: "내 프로필 얼굴" })).toBeVisible();
  const faces = owner.getByRole("button", { name: /^(기본|뾰루퉁|쿨쿨|헤헤|하트뿅)$/ });
  await expect(faces).toHaveText(["기본", "뾰루퉁", "쿨쿨", "헤헤", "하트뿅"]);
  await expect(owner.getByRole("button", { name: "기본" })).toHaveAttribute("aria-pressed", "true");

  // 프로필 얼굴은 얼굴만 잘라 보여 주고(모자 포함), 고르는 즉시 바뀐다.
  const myFace = seen(owner, "my-face");
  await expect(myFace.locator('[data-part="hat"]')).toHaveCSS("background-image", /hat_03\.png/);
  for (const [name, image] of [
    ["뾰루퉁", /face_02\.png/],
    ["쿨쿨", /face_03\.png/],
    ["하트뿅", /face_05\.png/],
    ["헤헤", /face_04\.png/],
  ] as const) {
    await owner.getByRole("button", { name }).click();
    await expect(myFace.locator('[data-part="face"]')).toHaveCSS("background-image", image);
    await expect(owner.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
  }

  await expect(myFace).toHaveAttribute("aria-busy", "false"); // 저장이 끝났다
  await owner.reload();
  await expect(owner.getByRole("button", { name: "헤헤" })).toHaveAttribute("aria-pressed", "true");
  await expect(myFace.locator('[data-part="face"]')).toHaveCSS("background-image", /face_04\.png/);

  // 방의 깜고와 홈의 내 얼굴도 같은 표정이다.
  await owner.getByRole("link", { name: "뒤로" }).click();
  await expect(owner).toHaveURL("/");
  await expect(face(owner)).toHaveCSS("background-image", /face_04\.png/);
  await expect(seen(owner, "profile").locator('[data-part="face"]')).toHaveCSS("background-image", /face_04\.png/);
});

test("FR-06 '친구만'인 방을 친구가 아닌 계정이 열면 '친구만 볼 수 있어요'가 나온다", async ({ browser }) => {
  await expect(owner.getByRole("button", { name: "친구만" })).toHaveAttribute("aria-pressed", "true");
  roomUrl = (await owner.getByRole("link", { name: "친구가 보는 내 방 보기" }).getAttribute("href"))!;
  expect(roomUrl).toMatch(/^\/room\/[0-9a-f-]{36}$/);

  visitor = await signUp(browser, "하늘");
  await visitor.goto(roomUrl);
  await expect(visitor.getByRole("heading", { name: "친구만 볼 수 있어요" })).toBeVisible();
  await expect(visitor.getByRole("link", { name: "뒤로" })).toBeVisible();
  // 방의 값은 화면에도, 서버가 내려 준 문서에도 없다.
  await expect(visitor.getByTestId("room")).toHaveCount(0);
  await expect(visitor.getByTestId("kkamgo")).toHaveCount(0);
  const html = await (await visitor.request.get(roomUrl)).text();
  expect(html).toContain("친구만 볼 수 있어요");
  expect(html).not.toContain("민지");
  expect(html).not.toContain("hat_03");

  // 로그인하지 않은 사람에게도 열리지 않는다.
  const anonymous = await (await browser.newContext()).newPage();
  await anonymous.goto(roomUrl);
  await expect(anonymous.getByRole("heading", { name: "친구만 볼 수 있어요" })).toBeVisible();
  await expect(anonymous.getByTestId("room")).toHaveCount(0);
  await anonymous.context().close();

  // 없는 방도 똑같이 보인다.
  await visitor.goto(`/room/${randomUUID()}`);
  await expect(visitor.getByRole("heading", { name: "친구만 볼 수 있어요" })).toBeVisible();
});

test("FR-03 꾸미기를 저장하면 홈과 남이 보는 내 방이 같다 (FR-06 '링크가 있는 사람' 방)", async () => {
  // 친구 기능(T06) 전이라, 남이 볼 수 있게 연 방으로 확인한다.
  await owner.getByRole("button", { name: "링크가 있는 사람" }).click();
  await expect(owner.getByRole("button", { name: "링크가 있는 사람" })).toHaveAttribute("aria-pressed", "true");
  const mine = await look(owner);
  expect(mine).toEqual({ bg: "2", hat: "hat_03.png", face: "face_04.png", frame: "sit" });

  await visitor.goto(roomUrl);
  await expect(visitor.getByRole("heading", { name: "민지의 방" })).toBeVisible();
  await expect(visitor.getByRole("link", { name: "뒤로" })).toBeVisible();
  await expect(room(visitor)).toHaveAttribute("data-bg", "2");
  expect(await look(visitor)).toEqual(mine);
  // 친구 방에는 깜고만 크게 놓인다(DESIGN 7장).
  await expect(visitor.locator('.room-stage [style*="tree_01.png"]')).toHaveCount(0);
  await expect(visitor.locator('.room-stage [style*="mailbox_01.png"]')).toHaveCount(0);
  await expect(visitor.locator('.room-stage [style*="board_01.png"]')).toHaveCount(0);
  // 남에게는 친구 코드와 꾸미기·공개 범위가 보이지 않는다.
  await expect(visitor.getByTestId("friend-code")).toHaveCount(0);
  await expect(visitor.getByRole("link", { name: "꾸미기" })).toHaveCount(0);

  // 주인이 보는 "친구가 보는 내 방"도 같은 모습이다.
  await owner.getByRole("link", { name: "친구가 보는 내 방 보기" }).click();
  await expect(owner).toHaveURL(roomUrl);
  await expect(owner.getByRole("heading", { name: "민지의 방" })).toBeVisible();
  expect(await look(owner)).toEqual(mine);

  // 다시 '친구만'으로 바꾸면 닫힌다.
  await owner.getByRole("link", { name: "뒤로" }).click();
  await owner.getByRole("button", { name: "친구만" }).click();
  await expect(owner.getByRole("button", { name: "친구만" })).toHaveAttribute("aria-pressed", "true");
  await visitor.reload();
  await expect(visitor.getByRole("heading", { name: "친구만 볼 수 있어요" })).toBeVisible();
});

test("FR-03 방이 없는 사람(로그인 전)에게 홈은 안내 화면이고, 주 버튼 '로그인'이 화면 아래에 고정된다", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("signed-out")).toBeVisible();
  await expect(page.getByTestId("room")).toHaveCount(0);
  const button = page.getByRole("link", { name: "로그인" });
  const box = await button.boundingBox();
  const viewport = page.viewportSize()!;
  expect(viewport.height - (box!.y + box!.height)).toBeLessThanOrEqual(24);
  expect(box!.x).toBe(20);
  await button.click();
  await expect(page).toHaveURL("/login");
  // 방이 없으면 꾸미기 서랍과 표정 고르기도 열리지 않는다.
  for (const path of ["/closet", "/friends"]) {
    await page.goto(path);
    await expect(page).toHaveURL("/login");
  }
});
