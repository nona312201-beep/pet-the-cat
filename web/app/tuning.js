// 集中 v2.1.0 的互動門檻、速度、時間與音量參數。
// 時間依欄位名稱使用秒或毫秒；以每秒更新的速率保留原演算法與運算順序。

// 畫格時間上限避免背景分頁回到前景時跳過反應。
export const frame = {
  initialSeconds: .016, minSeconds: .001, maxSeconds: .05,
};

export const meter = {
  initialHappy: 10, initialIrritation: 10, max: 100,
  twitch: 45, look: 60, angry: 80,
};

// 指標速度使用模型像素／秒，低速撫摸對舒服值的增量較小。
export const touch = {
  motionSmoothing: .35, angleScale: 9000, angleLimit: .18, angleSmoothing: .08,
  minSpeed: 110, slowSpeed: 300, slowGain: .4, roughSpeed: 4800,
  reverseSpeed: -500, reverseSlope: 1.2, reversePenalty: .9,
  keyboardChinSpeed: 5, keyboardBackSpeed: .45,
  bellyPenalty: 1.4, happyGain: 11, goodIrritation: 1.2, dislikeIrritation: 26,
  roughIrritation: 22, cooldownIrritation: 22, overPettingIrritation: 7,
  pettingDecay: 2.5, calmDecay: 11, cooldownDecay: 6, happyDecay: 1.4,
};

export const bite = {
  windup: .16, holdUntil: .45, retreatSeconds: .35, end: .85,
  start: .001, shakeSeconds: .45, flashDecay: 2.5, markSeconds: 4,
  happyRetained: .35, afterIrritation: 60, cooldownSeconds: 2.8, recoilDecay: 5,
};

export const roll = {
  rollIrritation: 25, standIrritation: 50, standHappy: 40, speed: 6,
  sideThreshold: .5, messageThreshold: .6, almostHidden: .005, almostShown: .995,
};

export const reaction = {
  rubSmoothing: 3, pressSmoothing: 10, rumpRise: 3, rumpFall: 1.5,
  pawSeconds: .7, pawRise: 18, pawFall: 4, purrHappy: 55, purrIrritation: 50,
  vibrationInterval: 1.3, heartHappy: 45, heartIrritation: 45, heartRate: 1.6,
  chuffHappy: 45, chuffInterval: 3.4, chuffDelay: .24,
  squintHappy: 55, relaxedHappy: 60, relaxedIrritation: 40, relaxedSquint: .5,
  squintSmoothing: 7, lookSmoothing: 4, angerSmoothing: 10, angerRamp: 10,
  headThreshold: .5, headBobSpeed: 1.7, headTwitchSpeed: 31,
  tailIdleFrequency: .4, tailFrequencyGain: 2.6, tailCooldownFrequency: 1.2,
  tailIdleAmplitude: .1, tailAmplitudeGain: .5, tailIdleLift: .03,
  tailIrritationLift: .25, tailRumpLift: .35, tailSmoothing: .4,
};

// 表情動作持續 250 ms。相近側臉的淡接在動作峰值前後共 38 ms。
export const headTransition = {
  seconds: .25, zoom: .04, tilt: Math.PI/60,
  relatedMixSeconds: .038, interruptSeconds: 1/60, minimumEarOverlap: .9,
};

export const furMotion = {
  strokeRadius: 120, responseGain: .3, withGrainDot: .25, flattenGain: .8,
  withGrainPush: 14, againstGrainPush: 18, trailRate: 30,
  roughDecay: .04, shineDecay: 1.2, roughLengthSquared: 36,
  skinThreshold: .02, skinSpeed: 22, skinAmplitude: 5,
  reverseTrailDecay: .8, regularTrailDecay: .3,
};

export const visuals = {
  bodyBreathSpeed: 1.7, bellyBreathSpeed: 1.9, bellySwaySpeed: 2.4,
  shapeSpeed: 8, shapeLengthScale: 700, pixelRatioLimit: 2,
  particleSwaySpeed: 5, shakePixels: 16, warpEpsilon: 1e-4,
};

export const interfaceTiming = {
  messageMilliseconds: 900, metersMilliseconds: 100, messagePriority: 5,
  lowWarningVisibility: .5, growlVisibility: .8, adultDifficulty: 4,
  visibleReaction: .6, visibleRump: .5, visiblePaw: .5, visibleRub: 8,
  visibleRuffle: .08, defaultHandOpacity: 50,
};

// 音效的頻率為 Hz，音量是 Web Audio 的線性增益。
export const audio = {
  masterVolume: .9, noiseSeconds: 2, purrFilterHz: 200, purrPulseHz: 26,
  growlHz: 70, growlFilterHz: 360, growlPulseHz: 9, growlPulseDepth: 14,
  rubBandHz: 3200, rubBandQ: .6, rubPlaybackRate: .9,
  hissHz: 2500, hissAttack: .03, hissDecay: .6, hissVolume: .5,
  flinchHz: 1400, flinchAttack: .01, flinchDecay: .12, flinchVolume: .25,
  chuffHz: 480, chuffAttack: .02, chuffDecay: .2, chuffVolume: .7,
  burstSeconds: .7, envelopeFloor: .0001,
  purrMinHappy: 30, purrRange: 60, purrVolume: .6, purrSmoothing: .15,
  rubMaxSpeed: 4500, rubVolume: .16, rubFloor: .02, rubSmoothing: .05,
  growlThreshold: 70, growlRange: 30, growlVolume: .22, growlSmoothing: .12,
};

// 過關回地圖的移動轉場（worldmap.js）。時間單位：秒，Ms 結尾為毫秒；距離為地圖座標（地圖 1600×900）。
export const mapTravel = {
  irisMs: 450,          // 圓形收合／張開各自的時間
  starsAt: 0.45,        // 地圖張開後，新星星開始彈出的時間
  pullAt: 0.85,         // 開始拉遠鏡頭的時間
  pullMs: 600,          // 拉遠到同時框住兩關的時間
  framePad: 120,        // 框住路線時四周的留白
  frameMaxZoom: 2,      // 拉遠時最近不超過這個倍率
  walkSpeed: 360,       // 記號等速移動的速度（每秒地圖單位）
  walkMin: 0.9,         // 移動最短秒數
  walkMax: 1.8,         // 移動最長秒數（超過就加快）
  fogMs: 800,           // 經過入口後雲霧散開的時間
  footStep: 20,         // 每隔多遠印一個腳印
  footFadeMs: 800,      // 腳印淡出時間
  arriveMs: 500,        // 抵達後推近下一關的時間
  arriveZoom: 1.6,      // 抵達後鏡頭至少推近到這個倍率
  tokenRadius: 20,      // 玩家記號的圓底半徑（螢幕像素）
  enterIrisMs: 350,     // 從地圖進關卡時的圓形收合
};
