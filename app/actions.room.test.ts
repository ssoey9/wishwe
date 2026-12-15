import { beforeEach, describe, expect, it, vi } from "vitest";

// 서버 액션이 값을 다시 검사하는지 본다. DB까지 가는 확인은 lib/room.test.ts(Integration)에 있다.
const mocks = vi.hoisted(() => ({
  getAccount: vi.fn(),
  saveChoice: vi.fn(),
  saveFace: vi.fn(),
  saveVisibility: vi.fn(),
  // 실제 redirect처럼 던져서 그 뒤의 코드가 돌지 않게 한다.
  redirect: vi.fn((path: string) => {
    throw new Error(`redirect:${path}`);
  }),
  refresh: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));
vi.mock("@/lib/account", () => ({ getAccount: mocks.getAccount, createAccount: vi.fn() }));
vi.mock("@/lib/room", () => ({ saveChoice: mocks.saveChoice, saveFace: mocks.saveFace, saveVisibility: mocks.saveVisibility }));
vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));

import { changeFace, changeVisibility, saveRoom } from "./actions";

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getAccount.mockResolvedValue({ id: "me", closet: ["hat_01"] });
});

describe("FR-05 꾸미기 저장 액션", () => {
  it("FR-05 고른 모자·배경·포즈를 저장하고 내 방으로 돌아간다", async () => {
    await expect(saveRoom(null, form({ hatId: "3", bg: "2", pose: "3" }))).rejects.toThrow("redirect:/");
    expect(mocks.saveChoice).toHaveBeenCalledExactlyOnceWith(expect.anything(), { hatId: 3, bg: 2, pose: 3 });
  });

  it("FR-05 잠긴 모자, 범위 밖의 값, 빠진 값은 DB에 보내지 않고 거절한다", async () => {
    const rejected: Record<string, string>[] = [
      { hatId: "6", bg: "1", pose: "1" }, // 옷장에 없는 잠긴 모자
      { hatId: "0", bg: "1", pose: "1" },
      { hatId: "1", bg: "5", pose: "1" },
      { hatId: "1", bg: "1", pose: "4" },
      { hatId: "1.5", bg: "1", pose: "1" },
      { hatId: "모자", bg: "1", pose: "1" },
      { hatId: "1", bg: "1" },
      {},
    ];
    for (const bad of rejected) {
      expect(await saveRoom(null, form(bad)), JSON.stringify(bad)).toBe("고를 수 없는 꾸미기예요");
    }
    expect(mocks.saveChoice).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("FR-05 옷장에 들어온 잠금 모자는 저장된다", async () => {
    mocks.getAccount.mockResolvedValue({ id: "me", closet: ["hat_01", "hat_07"] });
    await expect(saveRoom(null, form({ hatId: "7", bg: "1", pose: "1" }))).rejects.toThrow("redirect:/");
    expect(mocks.saveChoice).toHaveBeenCalledExactlyOnceWith(expect.anything(), { hatId: 7, bg: 1, pose: 1 });
  });

  it("FR-05 가입하지 않은 사람의 저장은 로그인 화면으로 보내고 저장하지 않는다", async () => {
    mocks.getAccount.mockResolvedValue(null);
    await expect(saveRoom(null, form({ hatId: "3", bg: "2", pose: "3" }))).rejects.toThrow("redirect:/login");
    expect(mocks.saveChoice).not.toHaveBeenCalled();
  });
});

describe("FR-25 표정 액션", () => {
  it("FR-25 표정 5종은 저장하고 화면을 새로 그린다", async () => {
    for (const face of ["default", "pout", "sleepy", "hehe", "heart"]) await changeFace(face);
    expect(mocks.saveFace.mock.calls.map((call) => call[1])).toEqual(["default", "pout", "sleepy", "hehe", "heart"]);
    expect(mocks.refresh).toHaveBeenCalledTimes(5);
  });

  it("FR-25 5종이 아닌 표정과 가입하지 않은 사람의 요청은 저장하지 않는다", async () => {
    await expect(changeFace("angry")).rejects.toThrow("없는 표정이에요");
    await expect(changeFace("")).rejects.toThrow("없는 표정이에요");
    mocks.getAccount.mockResolvedValue(null);
    await expect(changeFace("hehe")).rejects.toThrow("redirect:/login");
    expect(mocks.saveFace).not.toHaveBeenCalled();
  });
});

describe("FR-06 공개 범위 액션", () => {
  it("FR-06 친구만·링크가 있는 사람 두 가지만 저장한다", async () => {
    await changeVisibility(form({ visibility: "link" }));
    await changeVisibility(form({ visibility: "friends" }));
    expect(mocks.saveVisibility.mock.calls.map((call) => call[1])).toEqual(["link", "friends"]);
    expect(mocks.refresh).toHaveBeenCalledTimes(2);
  });

  it("FR-06 모르는 값과 가입하지 않은 사람의 요청은 저장하지 않는다", async () => {
    await expect(changeVisibility(form({ visibility: "public" }))).rejects.toThrow("없는 공개 범위예요");
    await expect(changeVisibility(form({}))).rejects.toThrow("없는 공개 범위예요");
    mocks.getAccount.mockResolvedValue(null);
    await expect(changeVisibility(form({ visibility: "link" }))).rejects.toThrow("redirect:/login");
    expect(mocks.saveVisibility).not.toHaveBeenCalled();
  });
});
