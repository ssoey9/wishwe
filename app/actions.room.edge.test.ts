// unit_tester 추가: FR-05·06·25 서버 액션의 경계 사례.
// 기대값은 SPEC 9.1("서버에서 한 번 더 검사"), FR-05·06·25·27에서 가져왔다. DB까지 가는 확인은 lib/room.edge.test.ts에 있다.
import { beforeEach, describe, expect, it, vi } from "vitest";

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

function form(values: Record<string, string | Blob>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  // 앞 테스트가 "DB가 거절한다"로 바꿔 둔 저장 함수를 되돌린다.
  for (const save of [mocks.saveChoice, mocks.saveFace, mocks.saveVisibility]) save.mockReset();
  mocks.getAccount.mockResolvedValue({ id: "me", closet: ["hat_01"] });
});

describe("FR-05 꾸미기 저장 액션 경계 (unit_tester)", () => {
  it("FR-05 잠금은 요청에 딸려 온 값이 아니라 서버가 읽은 옷장으로 판단한다", async () => {
    for (const hatId of ["6", "7", "8", "9"]) {
      const forged = form({ hatId, bg: "1", pose: "1", closet: `hat_0${hatId}`, locked: "false" });
      forged.append("closet", "hat_06");
      expect(await saveRoom(null, forged), `hat ${hatId}`).toBe("고를 수 없는 꾸미기예요");
    }
    expect(mocks.saveChoice).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("FR-05 음수·무한대·숫자가 아닌 값·범위를 살짝 벗어난 값은 DB에 보내지 않는다", async () => {
    const good = { hatId: "1", bg: "1", pose: "1" };
    const odd = ["-1", "Infinity", "-Infinity", "NaN", "1e3", "10", "0.999", "5.5", " ", "", "null", "undefined", "true", "1,2", "hat_01"];
    for (const value of odd) {
      for (const key of ["hatId", "bg", "pose"]) {
        const result = await saveRoom(null, form({ ...good, [key]: value }));
        expect(result, `${key}=${JSON.stringify(value)}`).toBe("고를 수 없는 꾸미기예요");
      }
    }
    // 값 대신 파일이 와도 마찬가지다.
    expect(await saveRoom(null, form({ ...good, hatId: new Blob(["1"]) }))).toBe("고를 수 없는 꾸미기예요");
    expect(mocks.saveChoice).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("FR-05 경계 안쪽 값(모자 1·5, 배경 1·4, 포즈 1·3)은 저장한다", async () => {
    for (const [hatId, bg, pose] of [
      [1, 1, 1],
      [5, 4, 3],
    ]) {
      await expect(saveRoom(null, form({ hatId: String(hatId), bg: String(bg), pose: String(pose) }))).rejects.toThrow("redirect:/");
      expect(mocks.saveChoice).toHaveBeenLastCalledWith(expect.anything(), { hatId, bg, pose });
    }
    expect(mocks.saveChoice).toHaveBeenCalledTimes(2);
  });

  it("FR-05 서랍이 고르는 세 가지만 DB로 간다: 표정·닉네임·공개 범위가 요청에 섞여 와도 넘기지 않는다", async () => {
    const extra = form({ hatId: "2", bg: "3", pose: "2", face: "heart", nickname: "남의이름", visibility: "link", light: "4", userId: "other" });
    await expect(saveRoom(null, extra)).rejects.toThrow("redirect:/");
    expect(mocks.saveChoice).toHaveBeenCalledExactlyOnceWith(expect.anything(), { hatId: 2, bg: 3, pose: 2 });
    expect(mocks.saveFace).not.toHaveBeenCalled();
    expect(mocks.saveVisibility).not.toHaveBeenCalled();
  });

  it("FR-05 DB가 거절하면(잠긴 모자 등) 저장된 것처럼 내 방으로 넘어가지 않는다", async () => {
    mocks.saveChoice.mockRejectedValue(new Error("hat is locked"));
    const result = await saveRoom(null, form({ hatId: "3", bg: "2", pose: "3" })).catch((error: Error) => error);
    // 오류를 던지든 안내 문구를 돌려주든, 성공한 것처럼 "/"로 보내지만 않으면 된다.
    expect(mocks.redirect).not.toHaveBeenCalledWith("/");
    expect(result).not.toBeNull();
  });
});

describe("FR-25 표정 액션 경계 (unit_tester)", () => {
  it("FR-25 문자열이 아닌 값이나 철자가 다른 표정이 와도 저장하지 않는다", async () => {
    for (const value of [null, undefined, 0, 1, true, {}, { id: "hehe" }, ["hehe"], "Hehe", "HEART", "hehe ", " hehe", "기본", "헤헤", "face_04"]) {
      await expect(changeFace(value as string), JSON.stringify(value)).rejects.toThrow();
    }
    expect(mocks.saveFace).not.toHaveBeenCalled();
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("FR-25 DB가 거절하면 바뀐 것처럼 화면을 새로 그리지 않는다", async () => {
    mocks.saveFace.mockRejectedValue(new Error("invalid face"));
    await expect(changeFace("hehe")).rejects.toThrow();
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});

describe("FR-06 공개 범위 액션 경계 (unit_tester)", () => {
  it("FR-06 철자·대소문자·공백이 다른 값, 화면의 이름, 파일은 저장하지 않는다", async () => {
    for (const value of ["Friends", "LINK", "link ", " friends", "친구만", "링크가 있는 사람", "", "public", "all", "null", new Blob(["link"])]) {
      await expect(changeVisibility(form({ visibility: value })), String(value)).rejects.toThrow();
    }
    expect(mocks.saveVisibility).not.toHaveBeenCalled();
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("FR-06 값이 여러 개 와도 하나만 저장하고, 그 값은 두 가지 중 하나다", async () => {
    const twice = form({ visibility: "friends" });
    twice.append("visibility", "link");
    await changeVisibility(twice);
    expect(mocks.saveVisibility).toHaveBeenCalledTimes(1);
    expect(["friends", "link"]).toContain(mocks.saveVisibility.mock.calls[0][1]);
  });

  it("FR-06 DB가 거절하면 바뀐 것처럼 화면을 새로 그리지 않는다", async () => {
    mocks.saveVisibility.mockRejectedValue(new Error("invalid visibility"));
    await expect(changeVisibility(form({ visibility: "link" }))).rejects.toThrow();
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});
