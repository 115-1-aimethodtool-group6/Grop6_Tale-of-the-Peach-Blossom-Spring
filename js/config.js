// 集中管理所有可調參數（時間單位：毫秒，除非另註）
export const CFG = {
  // 場景與動畫
  sceneFadeMs: 500,        // 背景交叉淡入淡出 400–600
  blackFadeMs: 700,        // 入洞漸黑
  whiteFadeMs: 800,        // 通關漸白 600–900
  charInMs: 340,           // 立繪進退場 250–400
  charShiftPct: 3,         // 立繪進場水平位移 (%)
  typeMsPerChar: 32,       // 對話逐字顯示間隔
  choiceGuardMs: 350,      // 選項出現後防誤觸時間
  advanceGuardMs: 120,     // 對話連點防抖

  // 音訊
  bgmFadeMs: 1200,         // BGM 淡入淡出
  bgmDefaultVol: 0.22,     // 建議 0.20–0.25
  sfxDefaultVol: 0.6,
  ambDefaultVol: 0.5,
  bgmScenes: ['home', 'node3', 'node4', 'endingB', 'endingC'], // 僅這些場景播放 BGM

  // 節點0 捕魚
  fishing: {
    durationSec: 20, riverSpeed: 95, fishSpeedExtra: 55, spawnEverySec: 0.95,
    laneRatios: [0.33, 0.5, 0.67], boatWidthRatio: 0.16, fishLongSide: 112,
    reduceFishFromSec: 15, petalsFromSec: 14, boatMoveRate: 9, endHoldMs: 2200,
    catchHalfWidth: 46, catchTop: 100, catchBottom: 50,
  },
  // 節點2 穿洞
  cave: {
    W: 960, H: 540, groundY: 450, playerX: 230, spriteScale: 0.5,
    speed: 265, easySpeedMul: 0.8, lengthSec: 25, hearts: 3, invincibleMs: 800,
    jumpApex: 235, jumpTimeSec: 1.5, jumpBufferSec: 0.18, failsForEasy: 2,
    gapMin: 600, gapMax: 720, // 障礙之間的水平間距 (px)；簡易模式 ×1.25
  },
  // 節點3 尋物
  hunt: { hintTextAfterWrong: 3 },
  // 節點4 朝代拼圖
  dynasty: { highlightAfterSec: 20, correct: ['qin', 'han', 'wei', 'jin'] },
  // 節點5
  quiz: { total: 5 },
};

export const STORAGE_KEYS = {
  progress: 'peach_progress_v1',
  collection: 'peach_collection_v1',
  settings: 'peach_settings_v1',
};
