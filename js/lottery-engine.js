import {
  db,
  doc,
  getDoc,
  setDoc,
  runTransaction,
  serverTimestamp
} from "./firebase-init.js";

/**
 * 諾貝爾牙醫診所專屬版《聖誕星星躲貓貓》使用全新獨立集合 `nobel_star_clinics`，
 * 與原本長青的 `clinics`、`star_clinics` 完全隔離，互不干擾。
 */
export const CLINICS_COLLECTION = "nobel_star_clinics";
export const DEFAULT_CLINIC_ID = "nobel";
export const DEFAULT_CLINIC_NAME = "諾貝爾牙醫診所";

/**
 * 正式活動開始日期（台灣時間）：在此日期之前自動啟用「活動前測試預覽版」，
 * 12/21 正式開跑後會自動切換為正式模式並隱藏所有測試按鈕。
 */
export const EVENT_START_DATE = "2026-12-21";
export const DEFAULT_EVENT_START_AT = "2026-12-21T09:00";
export const DEFAULT_EVENT_END_AT = "2026-12-26T21:00";

/**
 * 取得台灣時間（Asia/Taipei）的今日日期字串 YYYY-MM-DD
 */
export function getTaipeiDateString(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}

/**
 * 判斷目前是否為「正式開跑前（2026/12/21 前）的測試預覽期間」
 */
export function isPreLaunchTestPeriod(date = new Date()) {
  return getTaipeiDateString(date) < EVENT_START_DATE;
}

/**
 * 格式化台灣時間顯示
 */
export function formatTaipeiDateTime(ts) {
  if (!ts) return "—";
  const d = typeof ts.toDate === "function" ? ts.toDate() : new Date(ts);
  return new Intl.DateTimeFormat("zh-TW", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).format(d);
}

/**
 * 取得台灣時間（Asia/Taipei）的現在時間字串 YYYY-MM-DDTHH:mm（供比較活動起訖時間）
 */
export function getTaipeiDateTimeLocalString(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hh = map.hour === "24" ? "00" : map.hour;
  return `${map.year}-${map.month}-${map.day}T${hh}:${map.minute}`;
}

/**
 * 判斷活動目前時間狀態：'active' | 'not_started' | 'ended'
 */
export function getEventScheduleStatus(clinic, nowDate = new Date()) {
  if (!clinic || clinic.testMode || isPreLaunchTestPeriod(nowDate)) return "active";
  const nowStr = getTaipeiDateTimeLocalString(nowDate);
  if (clinic.eventStartAt && nowStr < clinic.eventStartAt) return "not_started";
  if (clinic.eventEndAt && nowStr > clinic.eventEndAt) return "ended";
  return "active";
}

/**
 * 將 YYYY-MM-DDTHH:mm 格式化為親切的中文顯示（如 2026/12/21 09:00）
 */
export function formatScheduleLabel(dtStr) {
  if (!dtStr) return "";
  return dtStr.replace(/-/g, "/").replace("T", " ");
}

export const PRIZE_KEYS = ["p3", "p4"];

export const DEFAULT_PRIZE_META = {
  p3: { name: "清新隨行獎", giftName: "白人旅行組超值套裝" },
  p4: { name: "微笑陪伴獎", giftName: "微笑帆布袋" }
};

/**
 * 判斷獎項是否啟用（相容舊資料：未設定 enabled 時視為啟用）
 */
export function isPrizeEnabled(prize) {
  return Boolean(prize && prize.enabled !== false);
}

/**
 * 取得診所所有已啟用的獎項（依 p3、p4 排序）
 */
export function getEnabledPrizes(clinic) {
  if (!clinic || !clinic.prizes) return [];
  return PRIZE_KEYS
    .map((k) => clinic.prizes[k])
    .filter((p) => isPrizeEnabled(p));
}

/**
 * 建立新診所時的預設活動資料（諾貝爾牙醫診所專屬 2 項共 50 份：35 + 15）
 */
export function createDefaultClinicData(clinicId = DEFAULT_CLINIC_ID, clinicName = DEFAULT_CLINIC_NAME, options = {}) {
  const prizeOverrides = (options && options.prizes) || {};
  const basePrizes = {
    p3: {
      id: "p3",
      order: 1,
      enabled: true,
      badge: "",
      name: "清新隨行獎",
      giftName: "白人旅行組超值套裝",
      desc: "外出旅行也能維持口腔清新，笑容更自信。",
      total: 35,
      remaining: 35,
      weight: 35,
      startDate: "",
      endDate: "",
      dailyLimit: 0,
      allowFinalDayCatchup: false,
      dailyDrawn: {}
    },
    p4: {
      id: "p4",
      order: 2,
      enabled: true,
      badge: "",
      name: "微笑陪伴獎",
      giftName: "微笑帆布袋",
      desc: "簡約實用，輕鬆收納日常所需，讓微笑時刻相伴。",
      total: 15,
      remaining: 15,
      weight: 15,
      startDate: "",
      endDate: "",
      dailyLimit: 0,
      allowFinalDayCatchup: false,
      dailyDrawn: {}
    }
  };

  const prizes = {};
  for (const k of PRIZE_KEYS) {
    const ov = prizeOverrides[k] || {};
    const merged = { ...basePrizes[k], ...ov };
    merged.enabled = ov.enabled !== undefined ? Boolean(ov.enabled) : true;
    merged.total = Math.max(0, Math.floor(Number(merged.total) || 0));
    merged.remaining = ov.remaining !== undefined
      ? Math.max(0, Math.floor(Number(ov.remaining) || 0))
      : merged.total;
    merged.weight = Math.max(1, Math.floor(Number(merged.weight) || 1));
    merged.dailyLimit = Math.max(0, Math.floor(Number(merged.dailyLimit) || 0));
    prizes[k] = merged;
  }

  return {
    clinicId,
    clinicName,
    eventTitle: "聖誕星星躲貓貓",
    eventSubtitle: "諾貝爾牙醫診所・尋找幸福・微笑迎新",
    eventPeriodText: "2026/12/21 – 12/26",
    // 活動抽獎起訖時間（台灣時間 YYYY-MM-DDTHH:mm；預設對應診所營業時間 12/21 09:00 – 12/26 21:00）
    eventStartAt: options.eventStartAt !== undefined ? options.eventStartAt : DEFAULT_EVENT_START_AT,
    eventEndAt: options.eventEndAt !== undefined ? options.eventEndAt : DEFAULT_EVENT_END_AT,
    isPaused: false,
    // 測試模式開啟時，會暫時忽略日期鎖與每日上限，方便活動前測試
    testMode: false,
    // 每支手機限抽一次（掃 QR Code 參加）
    deviceMode: "mobile",
    // 現場工作人員核銷暗碼（預設 0808，可於後台修改）
    staffPin: "0808",
    // 專屬後台登入密碼（預設 2026，可於後台修改）
    adminPassword: String((options && options.adminPassword) || "2026").trim(),
    lastPrizeId: "",
    totalDraws: 0,
    prizes,
    consolation: {
      id: "consolation",
      badge: "暖心禮",
      name: "歲末暖心祝福禮",
      giftName: "諾貝爾牙醫診所歲末暖心祝福禮",
      desc: "感恩每一份信任，祝福您聖誕快樂・微笑迎新歲！"
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };
}

/**
 * 產生易於櫃檯核對的領獎編號，例如 STAR-7K3M9A
 */
function generateClaimCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  const buf = new Uint8Array(6);
  crypto.getRandomValues(buf);
  for (let i = 0; i < buf.length; i++) {
    code += chars[buf[i] % chars.length];
  }
  return `STAR-${code}`;
}

/**
 * 判斷某獎項在今天是否符合抽出資格（停用的獎項絕不會被抽出）
 */
export function isPrizeEligibleToday(prize, todayStr, testMode = false) {
  if (!isPrizeEnabled(prize) || Number(prize.remaining) <= 0) return false;
  if (testMode) return true;

  if (prize.startDate && todayStr < prize.startDate) return false;
  if (prize.endDate && todayStr > prize.endDate) return false;

  const limit = Number(prize.dailyLimit) || 0;
  if (limit > 0) {
    const drawnToday = Number((prize.dailyDrawn && prize.dailyDrawn[todayStr]) || 0);
    // 若設定 allowFinalDayCatchup（如 12/24-12/26 的聖誕驚喜獎），最後一天可消化剩餘庫存
    const isFinalDayCatchup = Boolean(prize.allowFinalDayCatchup && prize.endDate && todayStr === prize.endDate);
    if (!isFinalDayCatchup && drawnToday >= limit) {
      return false;
    }
  }
  return true;
}

/**
 * 依權重與剩餘庫存比例進行加權隨機抽獎（確保各獎項均勻消耗）
 */
function pickWeightedPrize(candidates) {
  const weighted = candidates.map((p) => {
    const baseWeight = Math.max(1, Number(p.weight) || 1);
    const total = Math.max(1, Number(p.total) || 1);
    const ratio = Math.max(0.05, Number(p.remaining) / total);
    return {
      prize: p,
      score: baseWeight * ratio
    };
  });

  const sum = weighted.reduce((acc, item) => acc + item.score, 0);
  let r = Math.random() * sum;
  for (const item of weighted) {
    r -= item.score;
    if (r <= 0) return item.prize;
  }
  return weighted[weighted.length - 1].prize;
}

/**
 * 核心抽獎流程（使用 Firestore Transaction 原子交易，徹底防止多人同時掃碼超發或負庫存）
 */
export async function executeLotteryDraw(clinicId, starsFound = 5) {
  const clinicRef = doc(db, CLINICS_COLLECTION, clinicId);
  const claimId = generateClaimCode();
  const claimRef = doc(db, CLINICS_COLLECTION, clinicId, "claims", claimId);
  const todayStr = getTaipeiDateString();

  return await runTransaction(db, async (tx) => {
    const clinicSnap = await tx.get(clinicRef);
    if (!clinicSnap.exists()) {
      throw new Error("CLINIC_NOT_FOUND");
    }

    const clinic = clinicSnap.data();
    if (clinic.isPaused) {
      throw new Error("EVENT_PAUSED");
    }

    const scheduleStatus = getEventScheduleStatus(clinic);
    if (scheduleStatus === "not_started") {
      throw new Error("EVENT_NOT_STARTED");
    }
    if (scheduleStatus === "ended") {
      throw new Error("EVENT_ENDED");
    }

    const allPrizes = PRIZE_KEYS
      .map((k) => clinic.prizes && clinic.prizes[k])
      .filter(Boolean);

    // 1. 篩選今日符合資格（有庫存、符合日期、未達今日上限）的獎項
    // 正式開跑前（12/21 前）或後台開啟測試模式時，放寬日期與每日上限以便測試所有獎項
    const effectiveTestMode = Boolean(clinic.testMode) || todayStr < EVENT_START_DATE;
    const eligible = allPrizes.filter((p) =>
      isPrizeEligibleToday(p, todayStr, effectiveTestMode)
    );

    let selectedPrize = null;
    let isConsolation = false;

    if (eligible.length === 0) {
      // 50 份全數抽完或今日已無可抽獎項 → 自動降級為無限量「歲末暖心祝福禮」，絕不報錯
      isConsolation = true;
      selectedPrize = clinic.consolation || {
        id: "consolation",
        badge: "暖心禮",
        name: "歲末暖心祝福禮",
        giftName: "諾貝爾牙醫診所歲末暖心祝福禮",
        desc: "感恩每一份信任，祝福您聖誕快樂・微笑迎新歲！"
      };
    } else {
      // 2. 兩項獎品依剩餘庫存比例均勻配比抽出
      selectedPrize = pickWeightedPrize(eligible);
    }

    // 4. 原子更新分院庫存與狀態
    const clinicUpdates = {
      totalDraws: (Number(clinic.totalDraws) || 0) + 1,
      updatedAt: serverTimestamp()
    };

    if (!isConsolation) {
      const pid = selectedPrize.id;
      const currentRemaining = Number(clinic.prizes[pid].remaining) || 0;
      const currentDaily = Number(
        (clinic.prizes[pid].dailyDrawn && clinic.prizes[pid].dailyDrawn[todayStr]) || 0
      );

      // 二次保險：絕不允許變成負庫存
      if (currentRemaining <= 0) {
        isConsolation = true;
        selectedPrize = clinic.consolation;
      } else {
        clinicUpdates[`prizes.${pid}.remaining`] = currentRemaining - 1;
        clinicUpdates[`prizes.${pid}.dailyDrawn.${todayStr}`] = currentDaily + 1;
        clinicUpdates.lastPrizeId = pid;
      }
    }

    tx.update(clinicRef, clinicUpdates);

    // 5. 寫入領獎核銷憑證（未領取）
    const claimData = {
      claimId,
      clinicId,
      clinicName: clinic.clinicName || clinicId,
      starsFound: Number(starsFound) || 5,
      prizeId: selectedPrize.id,
      prizeBadge: selectedPrize.badge || (isConsolation ? "暖心禮" : "幸運星禮"),
      prizeName: selectedPrize.name,
      giftName: selectedPrize.giftName,
      prizeDesc: selectedPrize.desc || "",
      isConsolation,
      status: "unclaimed",
      drawnDate: todayStr,
      drawnAt: serverTimestamp(),
      redeemedAt: null,
      redeemedNote: ""
    };

    tx.set(claimRef, claimData);

    return {
      ...claimData,
      drawnAtLocal: new Date().toISOString()
    };
  });
}

/**
 * 現場工作人員核銷領獎（未領取 → 已核銷，原子交易防重複核銷）
 */
export async function redeemClaim(clinicId, claimId, staffPinInput, bypassPin = false) {
  const clinicRef = doc(db, CLINICS_COLLECTION, clinicId);
  const claimRef = doc(db, CLINICS_COLLECTION, clinicId, "claims", claimId);

  return await runTransaction(db, async (tx) => {
    const [clinicSnap, claimSnap] = await Promise.all([
      tx.get(clinicRef),
      tx.get(claimRef)
    ]);

    if (!clinicSnap.exists()) throw new Error("CLINIC_NOT_FOUND");
    if (!claimSnap.exists()) throw new Error("CLAIM_NOT_FOUND");

    const clinic = clinicSnap.data();
    const claim = claimSnap.data();

    if (!bypassPin) {
      const expectedPin = String(clinic.staffPin || "0808").trim();
      if (String(staffPinInput || "").trim() !== expectedPin) {
        throw new Error("INVALID_PIN");
      }
    }

    if (claim.status === "redeemed") {
      throw new Error("ALREADY_REDEEMED");
    }

    tx.update(claimRef, {
      status: "redeemed",
      redeemedAt: serverTimestamp(),
      redeemedNote: bypassPin ? "後台管理者核銷" : "櫃檯現場核銷"
    });

    return {
      ...claim,
      status: "redeemed",
      redeemedAtLocal: new Date().toISOString()
    };
  });
}

/**
 * 若諾貝爾牙醫診所尚未建立，自動初始化（50 份：清新隨行獎 35 份 ＋ 微笑陪伴獎 15 份）
 */
export async function ensureDemoClinicExists(clinicId = DEFAULT_CLINIC_ID) {
  const ref = doc(db, CLINICS_COLLECTION, clinicId);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, createDefaultClinicData(clinicId, DEFAULT_CLINIC_NAME));
  }
  return ref;
}
