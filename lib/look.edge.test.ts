// unit_tester 추가: FR-03·05·25 경계 사례.
// 기대값은 SPEC FR-03·05·25·27, SPEC 9.4(에셋 규칙), DESIGN 10.2(배경·조명 색)에서 가져왔다.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FACES, POSES, ROOM_BGS, canWearHat, faceImages, hatChoices, isFace, parseChoice, pick, toLook, type Look } from "./look";

const saved: Look = { face: "default", hatId: 1, bg: 1, pose: 1 };
const closet = ["hat_01"];

/** PNG의 가로·세로(IHDR). */
function pngSize(file: string): [number, number] {
  const bytes = readFileSync(file);
  expect(bytes.subarray(1, 4).toString("latin1"), file).toBe("PNG");
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}

describe("FR-03 스포트라이트 방 경계 (unit_tester)", () => {
  it("FR-03 조명 색 4가지: 방의 벽·바닥·빛줄기·고인 빛 값이 DESIGN 10.2의 표와 같고, 쓰지 않기로 한 파랑은 없다", () => {
    const design: Record<string, Record<string, string>> = {
      하늘빛: { wall: "#d1dbe8", floor: "#c4cddd", beam: "#ebeee4", spot: "#fbf1d4" },
      밤: { wall: "#374162", floor: "#586180", beam: "#828189", spot: "#d9cbb6" },
      분홍: { wall: "#d79ea0", floor: "#e1b6ad", beam: "#f3bca9", spot: "#fcdebd" },
      초록: { wall: "#7a8c76", floor: "#8f966a", beam: "#b9bba1", spot: "#f4e4b9" },
    };
    const css = readFileSync("app/globals.css", "utf8");
    const tokenValue = (token: string) => css.match(new RegExp(`${token}:\\s*(#[0-9a-fA-F]{6});`))?.[1].toLowerCase();

    expect(ROOM_BGS).toHaveLength(4);
    for (const { id, name } of ROOM_BGS) {
      const block = css.split(`.room[data-bg="${id}"] {`)[1]?.split("}")[0] ?? "";
      for (const part of ["wall", "floor", "beam", "spot"]) {
        const token = block.match(new RegExp(`--${part}:\\s*var\\((--color-[a-z-]+)\\);`))?.[1];
        expect(token, `bg ${id} ${part}`).toBeDefined();
        expect(tokenValue(token!), `${name} ${part}`).toBe(design[name][part]);
      }
    }
    // DEC-015: 배경 시트의 파랑(벽 #6e809c)은 하늘빛이 대신한다.
    expect(css.toLowerCase()).not.toContain("#6e809c");
  });

  it("FR-03 표정 5 × 모자 9 × 배경 4 × 포즈 3 어느 조합을 저장해도 홈(내 계정 행)과 친구(get_room 행)가 같은 모습을 그린다", () => {
    let count = 0;
    for (const { id: face } of FACES) {
      for (let hatId = 1; hatId <= 9; hatId++) {
        for (const { id: bg } of ROOM_BGS) {
          for (const { id: pose } of POSES) {
            const mine = { id: "u", nickname: "민지", friendCode: "ABC234", visibility: "link", closet: ["hat_01"], face, hatId, room: { bg, light: bg, pose } };
            const seenByFriend = { nickname: "민지", face, hatId, room: { bg, light: bg, pose } };
            expect(toLook(seenByFriend)).toEqual(toLook(mine));
            // 저장한 값 그대로다(다른 값으로 바뀌어 그려지지 않는다).
            expect(toLook(mine)).toEqual({ face, hatId, bg, pose });
            count++;
          }
        }
      }
    }
    expect(count).toBe(540);
  });
});

describe("FR-05 꾸미기 서랍 경계 (unit_tester)", () => {
  it("FR-05 확인: 고를 수 있는 모자 어느 것을 골라도 저장 전 미리보기의 깜고가 그 모자를 쓴다", () => {
    const all = ["hat_01", "hat_06", "hat_07", "hat_08", "hat_09"];
    for (let hatId = 1; hatId <= 9; hatId++) {
      const preview = pick(saved, { hatId }, all);
      expect(preview.hatId).toBe(hatId);
      expect(faceImages(preview).hat).toBe(`/assets/hat/hat_0${hatId}.png`);
    }
  });

  it("FR-05 저장 전 되돌리기: 고른 것을 비우면 저장된 모습이고, 미리보기는 저장된 모습을 건드리지 않는다", () => {
    const frozen = Object.freeze({ ...saved, face: "hehe" as const, hatId: 2 });
    const preview = pick(pick(pick(frozen, { hatId: 4 }, closet), { bg: 3 }, closet), { pose: 2 }, closet);
    expect(preview).toEqual({ face: "hehe", hatId: 4, bg: 3, pose: 2 });
    expect(frozen).toEqual({ face: "hehe", hatId: 2, bg: 1, pose: 1 });
    // 되돌리기 = 고른 것이 없는 미리보기
    expect(pick(frozen, {}, closet)).toEqual(frozen);
  });

  it("FR-05 모자 칸은 9개이고 옷장이 비어 있어도 기본 5종은 열려 있고 4종은 잠겨 있다 (FR-27: 기본 5 + 잠김 4)", () => {
    for (const items of [[], ["hat_01"], ["headphone", "ticket"]]) {
      const hats = hatChoices(items);
      expect(hats.map((hat) => hat.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      expect(hats.filter((hat) => !hat.locked).map((hat) => hat.id)).toEqual([1, 2, 3, 4, 5]);
      expect(hats.filter((hat) => hat.locked)).toHaveLength(4);
    }
    // 잠긴 모자는 하나씩 풀린다. 하나가 풀려도 나머지는 그대로 잠겨 있다.
    expect(hatChoices(["hat_01", "hat_09"]).filter((hat) => hat.locked).map((hat) => hat.id)).toEqual([6, 7, 8]);
    expect(hatChoices(["hat_06", "hat_07", "hat_08", "hat_09"]).some((hat) => hat.locked)).toBe(false);
  });

  it("FR-05 옷장의 이름이 규칙(hat_06)과 다르면 잠긴 모자가 풀리지 않는다", () => {
    for (const item of ["hat_6", "HAT_06", "hat_06 ", " hat_06", "hat06", "hat_006", "6", "hat_10", "hat_00"]) {
      expect(canWearHat(6, [item]), item).toBe(false);
    }
    // 9종 밖의 번호는 옷장에 무엇이 있든 쓸 수 없다.
    expect(canWearHat(10, ["hat_10"])).toBe(false);
    expect(canWearHat(0, ["hat_00"])).toBe(false);
    expect(canWearHat(-1, ["hat_-1"])).toBe(false);
  });

  it("FR-05 서버 재검사: 숫자가 아니거나 정수가 아닌 값(NaN, 무한대, 음수, 불리언, 배열, 숫자 모양 문자열)은 거절한다", () => {
    const good = { hatId: 1, bg: 1, pose: 1 };
    expect(parseChoice(good, closet)).toEqual(good);
    const odd: unknown[] = [NaN, Infinity, -Infinity, -1, 0, 0.5, 1.0000001, 2 ** 31, true, [1], { id: 1 }, "1", "01", " 1", null, undefined];
    for (const value of odd) {
      for (const key of ["hatId", "bg", "pose"]) {
        expect(parseChoice({ ...good, [key]: value }, closet), `${key}=${String(value)}`).toBeNull();
      }
    }
    for (const input of [undefined, 1, true, "hatId=1&bg=1&pose=1", [1, 1, 1], [good]]) {
      expect(parseChoice(input, closet), JSON.stringify(input)).toBeNull();
    }
  });

  it("FR-05 잠긴 모자가 섞인 저장 요청은 배경·포즈가 옳아도 통째로 거절한다", () => {
    for (let hatId = 6; hatId <= 9; hatId++) {
      expect(parseChoice({ hatId, bg: 2, pose: 2 }, closet), `hat ${hatId}`).toBeNull();
      // 미리보기에서도 잠긴 모자는 씌워지지 않는다.
      expect(pick(saved, { hatId }, closet).hatId, `preview hat ${hatId}`).toBe(saved.hatId);
    }
  });
});

describe("FR-25 프로필 얼굴 경계 (unit_tester)", () => {
  it("FR-25 표정은 정확히 5종이고, 철자·대소문자·공백이 다르거나 문자열이 아니면 표정이 아니다", () => {
    expect(FACES).toHaveLength(5);
    expect(new Set(FACES.map((face) => face.id)).size).toBe(5);
    for (const value of ["Default", "DEFAULT", "default ", " default", "기본", "", "face_01", 0, 1, null, undefined, {}, ["default"], true]) {
      expect(isFace(value), JSON.stringify(value)).toBe(false);
    }
  });

  it("FR-25 얼굴 그림은 표정마다, 모자 그림은 모자마다 정해진다: 표정을 바꿔도 모자는 그대로이고 모자를 바꿔도 표정은 그대로다", () => {
    const names = ["기본", "뾰루퉁", "쿨쿨", "헤헤", "하트뿅"];
    for (const [i, { id, name }] of FACES.entries()) {
      expect(name).toBe(names[i]);
      for (let hatId = 1; hatId <= 9; hatId++) {
        expect(faceImages({ face: id, hatId })).toEqual({
          face: `/assets/kkamgo/face_0${i + 1}.png`,
          hat: `/assets/hat/hat_0${hatId}.png`,
        });
      }
    }
  });

  it("FR-25 프로필 얼굴에 쓰는 그림(표정 5, 모자 9)은 파일 이름 규칙을 지키고 모두 있다 (SPEC 9.4)", () => {
    const files = new Set<string>();
    for (const { id } of FACES) {
      for (let hatId = 1; hatId <= 9; hatId++) {
        const { face, hat } = faceImages({ face: id, hatId });
        files.add(face).add(hat);
      }
    }
    expect(files.size).toBe(14);
    for (const file of files) {
      expect(file).toMatch(/^\/assets\/(kkamgo\/face|hat\/hat)_\d\d\.png$/);
      expect(existsSync(`public${file}`), file).toBe(true);
    }
  });

  it("FR-25 얼굴·깜빡임 그림은 같은 크기의 정사각 칸이고, 모자 그림은 그보다 사방으로 40% 큰 같은 크기의 정사각 칸이며 자리 표시(hat_09)도 같은 크기다 (SPEC 9.4)", () => {
    const head = pngSize("public/assets/kkamgo/face_01.png");
    expect(head[0]).toBe(head[1]);
    const faces = [
      ...[1, 2, 3, 4, 5].map((n) => `public/assets/kkamgo/face_0${n}.png`),
      ...[1, 2].map((n) => `public/assets/kkamgo/blink_0${n}.png`),
    ];
    for (const file of faces) expect(pngSize(file), file).toEqual(head);
    // 큰 모자의 귀·끝이 잘리지 않게 모자 칸이 더 크다(app/_components/kkamgo-figure.tsx의 inset -40%).
    const hat = [Math.round(head[0] * 1.8), Math.round(head[1] * 1.8)];
    for (let n = 1; n <= 9; n++) expect(pngSize(`public/assets/hat/hat_0${n}.png`), `hat_0${n}`).toEqual(hat);
  });

  it("FR-04 몸 스프라이트는 같은 폭의 프레임 8칸이고, 방의 물건과 자리 표시 그림(트리·우편함·방명록 보드·zzz)이 있다 (SPEC 9.4)", () => {
    const [width, height] = pngSize("public/assets/kkamgo/body_01.png");
    expect(width % 8).toBe(0);
    expect(height).toBeGreaterThan(0);
    for (const file of ["room/tree_01.png", "room/mailbox_01.png", "room/board_01.png", "kkamgo/zzz_01.png"]) {
      const [w, h] = pngSize(`public/assets/${file}`);
      expect(w * h, file).toBeGreaterThan(0);
    }
  });
});
