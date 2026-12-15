"use server";

import { refresh } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createAccount, getAccount } from "@/lib/account";
import { buildFeed, timeAgo, type FeedCard } from "@/lib/feed";
import { FRIEND_CODE_RULE, friendErrorMessage, parseFriendCode } from "@/lib/friend";
import { blockUser, getFeedEvents, isUuid, requestFriend, requestFriendOfWish, respondFriend } from "@/lib/friends";
import { validateThanks } from "@/lib/gift";
import { giveErrorMessage, validateAmount } from "@/lib/give";
import { claimGuestGives, giveToWish } from "@/lib/gives";
import { GUEST_COOKIE, enterAsGuest, parseGuest } from "@/lib/guest";
import { guestbookErrorMessage, hideGuestbook, reportGuestbook, validateGuestbook, writeGuestbook } from "@/lib/guestbook";
import { letterErrorMessage, validateLetter } from "@/lib/letter";
import { openGift, postThanks, writeLetter } from "@/lib/letters";
import { parsePayLink } from "@/lib/pay-link";
import { isFace, parseChoice } from "@/lib/look";
import { NICKNAME_RULE, parseNickname } from "@/lib/nickname";
import { fetchProductInfo, type ProductInfo } from "@/lib/product-link";
import { react } from "@/lib/reactions";
import { saveChoice, saveFace, saveVisibility } from "@/lib/room";
import { isVisibility } from "@/lib/room-access";
import { createClient } from "@/lib/supabase/server";
import { isTestLoginEnabled } from "@/lib/test-login";
import { validateWish } from "@/lib/wish";
import { createWish } from "@/lib/wishes";

/** 폼 액션의 결과: 실패하면 안내 문구, 성공하면 다른 화면으로 넘어간다. */
export type FormError = string | null;

export async function signInWithProvider(provider: "kakao" | "google") {
  const supabase = await createClient();
  const origin = (await headers()).get("origin");
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: `${origin}/auth/callback` },
  });
  if (error) throw new Error(error.message);
  redirect(data.url);
}

/** 개발·테스트 전용 이메일 로그인(DEC-002). 계정이 없으면 만든다. */
export async function testLogin(_prev: FormError, formData: FormData): Promise<FormError> {
  if (!isTestLoginEnabled(process.env)) return "테스트 로그인은 꺼져 있어요";
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const supabase = await createClient();
  const signIn = await supabase.auth.signInWithPassword({ email, password });
  if (signIn.error) {
    const signUp = await supabase.auth.signUp({ email, password });
    if (signUp.error || !signUp.data.session) return "로그인하지 못했어요";
  }
  redirect((await getAccount(supabase)) ? "/" : "/welcome");
}

export async function signUpWithNickname(_prev: FormError, formData: FormData): Promise<FormError> {
  const nickname = parseNickname(formData.get("nickname"));
  if (!nickname) return NICKNAME_RULE;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) redirect("/login");
  await createAccount(supabase, nickname);
  // 게스트로 보탠 기록은 내 계정으로 옮긴다(FR-02)
  const cookieStore = await cookies();
  const guest = parseGuest(cookieStore.get(GUEST_COOKIE)?.value);
  if (guest) {
    await claimGuestGives(supabase, guest.token);
    cookieStore.delete(GUEST_COOKIE);
  }
  redirect("/");
}

/** 닉네임을 게스트 쿠키에 저장한다. 이미 토큰이 있으면 닉네임만 바꾼다. */
async function saveGuest(nickname: string) {
  const cookieStore = await cookies();
  const guest = enterAsGuest(nickname, parseGuest(cookieStore.get(GUEST_COOKIE)?.value), () =>
    crypto.randomUUID(),
  );
  cookieStore.set(GUEST_COOKIE, JSON.stringify(guest), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 365,
    path: "/",
  });
  return guest;
}

export async function enterGuest(_prev: FormError, formData: FormData): Promise<FormError> {
  const nickname = parseNickname(formData.get("nickname"));
  if (!nickname) return NICKNAME_RULE;
  await saveGuest(nickname);
  redirect("/");
}

/** 보냈어요(FR-11·12·30). 계정이 있으면 계정으로, 없으면 닉네임으로 게스트가 되어 기록한다. 값은 DB 함수가 다시 검사한다. */
export async function confirmGive(wishId: string, _prev: FormError, formData: FormData): Promise<FormError> {
  const amount = validateAmount(formData.get("amount"));
  if (!amount.ok) return amount.error;
  const supabase = await createClient();
  let guest = null;
  if (!(await getAccount(supabase))) {
    const nickname = parseNickname(formData.get("nickname")) ?? parseGuest((await cookies()).get(GUEST_COOKIE)?.value)?.nickname;
    if (!nickname) return NICKNAME_RULE;
    guest = await saveGuest(nickname);
  }
  try {
    await giveToWish(supabase, wishId, amount.value, guest);
  } catch (e) {
    return giveErrorMessage(e instanceof Error ? e.message : "");
  }
  redirect(`/w/${wishId}/give`);
}

/** 응원 편지 보내기(FR-16). 계정이 있으면 계정으로, 없으면 닉네임으로 게스트가 되어 쓴다. 값은 DB 함수가 다시 검사한다. */
export async function sendLetter(wishId: string, _prev: FormError, formData: FormData): Promise<FormError> {
  const checked = validateLetter({ body: formData.get("body"), paper: formData.get("paper"), props: formData.getAll("props") });
  if (!checked.ok) return checked.error;
  const supabase = await createClient();
  let guest = null;
  if (!(await getAccount(supabase))) {
    const nickname = parseNickname(formData.get("nickname")) ?? parseGuest((await cookies()).get(GUEST_COOKIE)?.value)?.nickname;
    if (!nickname) return NICKNAME_RULE;
    guest = await saveGuest(nickname);
  }
  try {
    await writeLetter(supabase, wishId, checked.value, guest);
  } catch (e) {
    return letterErrorMessage(e instanceof Error ? e.message : "");
  }
  redirect(`/w/${wishId}`);
}

/** 방명록 남기기(FR-22·29·30). 값은 DB 함수가 다시 검사하고, 성공하면 화면을 새로 읽는다. */
export async function signGuestbook(ownerId: string, _prev: FormError, formData: FormData): Promise<FormError> {
  const checked = validateGuestbook({ sticker: formData.get("sticker"), body: formData.get("body") });
  if (!checked.ok) return checked.error;
  const { supabase } = await signedIn();
  try {
    await writeGuestbook(supabase, ownerId, checked.value.sticker, checked.value.body);
  } catch (e) {
    return guestbookErrorMessage(e instanceof Error ? e.message : "");
  }
  refresh();
  return null;
}

/** 방명록 숨기기(주인) 또는 신고(방문자). 권한은 DB 함수가 정한다. */
export async function moderateGuestbook(id: string, action: "hide" | "report"): Promise<void> {
  if (!isUuid(id)) return;
  const { supabase } = await signedIn();
  try {
    await (action === "hide" ? hideGuestbook : reportGuestbook)(supabase, id);
  } catch {
    // 이미 숨겨졌거나 권한이 없으면 화면을 새로 읽을 뿐이다.
  }
  refresh();
}

/** 리액션(FR-23). 로그인하지 않았으면 로그인 화면으로 보낸다. */
export async function reactToWish(wishId: string, kind: string): Promise<void> {
  const { supabase } = await signedIn();
  try {
    await react(supabase, wishId, kind);
  } catch {
    // 내 위시이거나 닫힌 위시면 아무 일도 없다.
  }
  refresh();
}

/** 선물 열기(FR-15·17·18). 공개일·선택·아이템은 DB 함수가 정한다. */
export async function unwrapGift(wishId: string, _prev: FormError, formData: FormData): Promise<FormError> {
  const { supabase } = await signedIn();
  try {
    await openGift(supabase, wishId, String(formData.get("choice") ?? "") || null);
  } catch {
    return "선물을 열지 못했어요. 공개일과 선택을 확인해 주세요";
  }
  redirect(`/w/${wishId}/open`);
}

/** 고마움 인증(FR-19). 보탠 친구마다 알림이 1번씩 기록된다. */
export async function sendThanks(wishId: string, _prev: FormError, formData: FormData): Promise<FormError> {
  const checked = validateThanks({ imageUrl: formData.get("imageUrl"), note: formData.get("note") });
  if (!checked.ok) return checked.error;
  const { supabase } = await signedIn();
  try {
    await postThanks(supabase, wishId, checked.value.imageUrl, checked.value.note);
  } catch (e) {
    return e instanceof Error && e.message.includes("banned word") ? guestbookErrorMessage(e.message) : "인증하지 못했어요";
  }
  redirect(`/w/${wishId}/open`);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

/** 가입한 사람의 요청인지 확인한다. 아니면 로그인 화면으로 보낸다. */
async function signedIn() {
  const supabase = await createClient();
  const account = await getAccount(supabase);
  if (!account) redirect("/login");
  return { supabase, account };
}

/** 꾸미기 서랍의 저장(FR-05). 고른 값은 여기서 한 번, DB 함수가 한 번 더 검사한다. */
export async function saveRoom(_prev: FormError, formData: FormData): Promise<FormError> {
  const { supabase, account } = await signedIn();
  const choice = parseChoice(
    { hatId: Number(formData.get("hatId")), bg: Number(formData.get("bg")), pose: Number(formData.get("pose")) },
    account.closet,
  );
  if (!choice) return "고를 수 없는 꾸미기예요";
  await saveChoice(supabase, choice);
  redirect("/");
}

/** 표정 바꾸기(FR-25). 고르는 즉시 저장한다. */
export async function changeFace(face: string): Promise<void> {
  if (!isFace(face)) throw new Error("없는 표정이에요");
  const { supabase } = await signedIn();
  await saveFace(supabase, face);
  refresh();
}

/** 방 공개 범위 바꾸기(FR-06). */
export async function changeVisibility(formData: FormData): Promise<void> {
  const visibility = formData.get("visibility");
  if (!isVisibility(visibility)) throw new Error("없는 공개 범위예요");
  const { supabase } = await signedIn();
  await saveVisibility(supabase, visibility);
  refresh();
}

/** 링크 가져오기(FR-09). 못 가져오면 null이고, 화면은 직접 입력으로 이어 간다. */
export async function fetchProduct(url: string): Promise<ProductInfo | null> {
  await signedIn();
  return fetchProductInfo(url);
}

/** 위시 등록(FR-07). 값은 여기서 한 번, DB 함수가 한 번 더 검사한다. */
export async function registerWish(_prev: FormError, formData: FormData): Promise<FormError> {
  const { supabase } = await signedIn();
  const checked = validateWish(
    {
      title: formData.get("title"),
      price: formData.get("price"),
      imageUrl: formData.get("imageUrl"),
      productUrl: formData.get("productUrl"),
      revealAt: formData.get("revealAt"),
    },
    new Date(),
  );
  if (!checked.ok) return checked.error;
  const rawLink = String(formData.get("payLink") ?? "").trim();
  const payLink = rawLink ? parsePayLink(rawLink) : null;
  if (rawLink && !payLink) return "송금 링크는 카카오페이 링크(https://qr.kakaopay.com/…)만 쓸 수 있어요";
  let id: string;
  try {
    id = await createWish(supabase, checked.value, payLink);
  } catch (e) {
    return e instanceof Error && e.message === "active wish exists" ? "진행 중인 위시가 이미 있어요" : "위시를 저장하지 못했어요";
  }
  redirect(`/w/${id}`);
}

/** 친구 코드로 요청(FR-20). 서로 수락해야 친구라서, 보내면 상대가 수락할 때까지 '보낸 요청'이다. */
export async function addFriend(_prev: FormError, formData: FormData): Promise<FormError> {
  const code = parseFriendCode(formData.get("code"));
  if (!code) return FRIEND_CODE_RULE;
  const { supabase } = await signedIn();
  try {
    await requestFriend(supabase, code);
  } catch (e) {
    return friendErrorMessage(e instanceof Error ? e.message : "");
  }
  refresh();
  return null;
}

/** 받은 요청에 답하거나 차단한다(FR-20). op: accept · decline · block */
export async function friendAction(formData: FormData): Promise<void> {
  const user = String(formData.get("user") ?? "");
  const op = formData.get("op");
  if (!isUuid(user) || (op !== "accept" && op !== "decline" && op !== "block")) throw new Error("잘못된 요청이에요");
  const { supabase } = await signedIn();
  if (op === "block") await blockUser(supabase, user);
  else await respondFriend(supabase, user, op === "accept");
  refresh();
}

/** 보태기 뒤 '친구 맺기' 제안(FR-20): 그 위시 주인에게 요청한다. */
export async function suggestFriend(wishId: string): Promise<void> {
  const { supabase } = await signedIn();
  try {
    await requestFriendOfWish(supabase, wishId);
  } catch {
    // 이미 친구이거나 차단된 사이여도 친구 화면에서 상태를 본다
  }
  redirect("/friends");
}

export type FeedItem = FeedCard & { ago: string };

/** 피드 한 쪽(FR-21): 카드 20개와 다음 쪽 시작 시각. 시각 문구는 서버 시계로 만든다. */
export async function loadFeed(before: string | null): Promise<{ cards: FeedItem[]; next: string | null }> {
  const { supabase } = await signedIn();
  const { cards, next } = buildFeed(await getFeedEvents(supabase, before));
  const now = new Date();
  return { cards: cards.map((card) => ({ ...card, ago: timeAgo(card.at, now) })), next };
}
