import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FACES, POSES, ROOM_BGS, canWearHat, faceImages, hatChoices, isFace, parseChoice, pick, toLook, type Look } from "./look";

const saved: Look = { face: "default", hatId: 1, bg: 1, pose: 1 };
const closet = ["hat_01"];

describe("FR-03 스포트라이트 방", () => {
  it("FR-03 배경·조명은 하늘빛·밤·분홍·초록 4가지이고 저장 값은 1~4다", () => {
    expect(ROOM_BGS.map((bg) => [bg.id, bg.name])).toEqual([
      [1, "하늘빛"],
      [2, "밤"],
      [3, "분홍"],
      [4, "초록"],
    ]);
  });

  it("FR-03 네 가지 배경·조명마다 방의 색(벽·바닥·빛줄기·고인 빛)이 정해져 있다", () => {
    const css = readFileSync("app/globals.css", "utf8");
    for (const { id } of ROOM_BGS) {
      const block = css.split(`.room[data-bg="${id}"] {`)[1]?.split("}")[0] ?? "";
      for (const name of ["--wall", "--floor", "--beam", "--spot"]) {
        expect(block, `bg ${id} ${name}`).toMatch(new RegExp(`${name}: var\\(--color-[a-z-]+\\);`));
      }
    }
  });

  it("FR-03 저장한 값이 같으면 홈과 친구가 보는 방의 모습이 같다", () => {
    // 홈은 내 계정 행에서, 친구는 get_room이 내려 준 행에서 읽는다. 둘 다 같은 저장 값이다.
    const mine = { nickname: "민지", friendCode: "ABC234", face: "hehe", hatId: 4, room: { bg: 3, light: 3, pose: 2 } };
    const seenByFriend = { nickname: "민지", face: "hehe", hatId: 4, room: { bg: 3, light: 3, pose: 2 } };
    expect(toLook(mine)).toEqual({ face: "hehe", hatId: 4, bg: 3, pose: 2 });
    expect(toLook(seenByFriend)).toEqual(toLook(mine));
  });

  it("FR-03 알 수 없는 저장 값은 기본 모습으로 그린다", () => {
    expect(toLook({ face: "angry", hatId: 99, room: { bg: 5, pose: 0 } })).toEqual(saved);
    expect(toLook({ face: "heart", hatId: 9, room: { bg: 4, pose: 3 } })).toEqual({ face: "heart", hatId: 9, bg: 4, pose: 3 });
  });
});

describe("FR-05 꾸미기 서랍", () => {
  it("FR-05 모자를 고르면 저장 전의 미리보기가 그 모자로 바뀌고, 저장된 모습은 그대로다", () => {
    const preview = pick(saved, { hatId: 3 }, closet);
    expect(preview).toEqual({ ...saved, hatId: 3 });
    expect(faceImages(preview).hat).toBe("/assets/hat/hat_03.png");
    expect(saved.hatId).toBe(1);
  });

  it("FR-05 배경·조명과 포즈도 고르는 즉시 미리보기에 반영되고, 표정은 서랍에서 바뀌지 않는다", () => {
    const preview = pick(pick({ ...saved, face: "hehe" }, { bg: 2 }, closet), { pose: 3 }, closet);
    expect(preview).toEqual({ face: "hehe", hatId: 1, bg: 2, pose: 3 });
  });

  it("FR-05 모자 9종 가운데 No.01~05는 처음부터 고를 수 있고, No.06~09는 옷장에 있어야 고를 수 있다", () => {
    expect(hatChoices(closet).map((hat) => hat.locked)).toEqual([false, false, false, false, false, true, true, true, true]);
    expect(hatChoices(["hat_01", "hat_07"]).filter((hat) => !hat.locked).map((hat) => hat.id)).toEqual([1, 2, 3, 4, 5, 7]);
    expect(canWearHat(6, closet)).toBe(false);
    expect(canWearHat(6, ["hat_06"])).toBe(true);
  });

  it("FR-05 잠긴 모자나 범위 밖의 값을 고르면 미리보기가 바뀌지 않는다", () => {
    expect(pick(saved, { hatId: 6 }, closet)).toBe(saved);
    expect(pick(saved, { hatId: 10 }, closet)).toBe(saved);
    expect(pick(saved, { bg: 5 }, closet)).toBe(saved);
    expect(pick(saved, { pose: 0 }, closet)).toBe(saved);
  });

  it("FR-05 서버 재검사: 고를 수 없는 값이 섞인 저장 요청은 통째로 거절한다", () => {
    expect(parseChoice({ hatId: 5, bg: 4, pose: 3 }, closet)).toEqual({ hatId: 5, bg: 4, pose: 3 });
    expect(parseChoice({ hatId: 6, bg: 1, pose: 1 }, ["hat_06"])).toEqual({ hatId: 6, bg: 1, pose: 1 });
    for (const bad of [
      null,
      "1",
      {},
      { hatId: 6, bg: 1, pose: 1 },
      { hatId: 0, bg: 1, pose: 1 },
      { hatId: 1.5, bg: 1, pose: 1 },
      { hatId: "1", bg: 1, pose: 1 },
      { hatId: 1, bg: 0, pose: 1 },
      { hatId: 1, bg: 5, pose: 1 },
      { hatId: 1, bg: 1, pose: 4 },
      { hatId: 1, bg: 1 },
    ]) {
      expect(parseChoice(bad, closet), JSON.stringify(bad)).toBeNull();
    }
    // 요청에 다른 값이 딸려 와도 서랍이 고르는 세 가지만 남긴다.
    expect(parseChoice({ hatId: 2, bg: 2, pose: 2, face: "heart", nickname: "x" }, closet)).toEqual({ hatId: 2, bg: 2, pose: 2 });
  });

  it("FR-05 포즈는 산책·서기·앉기 세 가지다", () => {
    expect(POSES.map((pose) => [pose.id, pose.name])).toEqual([
      [1, "산책"],
      [2, "서기"],
      [3, "앉기"],
    ]);
  });
});

describe("FR-25 프로필 얼굴", () => {
  it("FR-25 표정은 기본·뾰루퉁·쿨쿨·헤헤·하트뿅 5종이다", () => {
    expect(FACES.map((face) => face.name)).toEqual(["기본", "뾰루퉁", "쿨쿨", "헤헤", "하트뿅"]);
    expect(FACES.every((face) => isFace(face.id))).toBe(true);
    expect(isFace("angry")).toBe(false);
    expect(isFace(undefined)).toBe(false);
  });

  it("FR-25 표정을 바꾸면 프로필 얼굴의 그림이 바뀌고, 얼굴에는 쓰고 있는 모자가 함께 나온다", () => {
    const before = faceImages({ face: "default", hatId: 4 });
    const after = faceImages({ face: "hehe", hatId: 4 });
    expect(before).toEqual({ face: "/assets/kkamgo/face_01.png", hat: "/assets/hat/hat_04.png" });
    expect(after).toEqual({ face: "/assets/kkamgo/face_04.png", hat: "/assets/hat/hat_04.png" });
  });

  it("FR-25 표정 5종은 서로 다른 그림이고, 그 파일이 모두 있다", () => {
    const images = FACES.map((face) => faceImages({ face: face.id, hatId: 1 }).face);
    expect(new Set(images).size).toBe(5);
    for (const image of images) expect(readFileSync(`public${image}`).length).toBeGreaterThan(0);
  });
});
