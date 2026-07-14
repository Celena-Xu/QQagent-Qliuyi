import { getSummaryBlockCategory } from "./summaryEngine";

export const Q_LIUYI_SETTINGS_STORAGE_KEY = "qq-agent-q-liuyi-settings-v1";

export const Q_LIUYI_GROUPS = [
  {
    id: "group-contest",
    name: "2026PCG AI产品大赛",
  },
  {
    id: "group-intern",
    name: "FDU游戏实习/交流群",
  },
  {
    id: "group-close",
    name: "602仙女聚集地",
  },
  {
    id: "group-hobby",
    name: "登山同好社",
  },
  {
    id: "group-game",
    name: "今晚开黑",
  },
];

export const Q_LIUYI_EXTRA_GROUPS = [
  {
    id: "group-fdu-freshmen-2025",
    name: "2025级FDU新生交流群",
  },
  {
    id: "group-switch-friends",
    name: "switch游戏同好交流群",
  },
  {
    id: "group-jiaofu-english",
    name: "交附闵分高三（2）班英语群",
  },
  {
    id: "group-fukufuku-family",
    name: "Fukufuku大家庭",
  },
  {
    id: "group-drtc-repair",
    name: "DRTC维修之路",
  },
  {
    id: "group-grade-five-three",
    name: "五（3）班",
  },
];

export const Q_LIUYI_SCOPE_GROUPS = [...Q_LIUYI_GROUPS, ...Q_LIUYI_EXTRA_GROUPS];

export const SCAN_MODE_OPTIONS = [
  {
    id: "smart",
    label: "智能留意",
    tag: "推荐",
    description: "重要消息即时发现，普通讨论结束后再整理。",
  },
  {
    id: "realtime",
    label: "及时留意",
    description: "更快发现 @我、文件、DDL 和活动变化。",
  },
  {
    id: "quiet",
    label: "低打扰",
    description: "只在未读较多或打开 QQ 时整理，减少打扰。",
  },
  {
    id: "manual",
    label: "仅手动",
    description: "不自动整理，需要时点击 Q留意再生成简报。",
  },
];

export const DEFAULT_Q_LIUYI_SETTINGS = {
  enabled: true,
  pausedUntil: null,
  scanMode: "smart",
  enabledGroupIds: Q_LIUYI_GROUPS.map((group) => group.id),
  enabledCategories: {
    mention: true,
    topic: true,
    activity: true,
  },
  enabledTriggerTypes: {
    "at-me": true,
    "file-upload": true,
    "ddl-mention": true,
    signup: true,
    schedule: true,
    vote: true,
    "id-collection": true,
  },
  personalizationEnabled: true,
  remindersEnabled: true,
  briefingEnabled: true,
  showPetNudge: true,
};

const VALID_SCAN_MODES = new Set(SCAN_MODE_OPTIONS.map((option) => option.id));

export function normalizeQLiuyiSettings(value) {
  const parsed = value && typeof value === "object" ? value : {};
  const enabledGroupIds = Array.isArray(parsed.enabledGroupIds)
    ? parsed.enabledGroupIds.filter((groupId) =>
        Q_LIUYI_SCOPE_GROUPS.some((group) => group.id === groupId),
      )
    : DEFAULT_Q_LIUYI_SETTINGS.enabledGroupIds;

  return {
    ...DEFAULT_Q_LIUYI_SETTINGS,
    ...parsed,
    enabled: parsed.enabled ?? DEFAULT_Q_LIUYI_SETTINGS.enabled,
    pausedUntil: parsed.pausedUntil ?? null,
    scanMode: VALID_SCAN_MODES.has(parsed.scanMode)
      ? parsed.scanMode
      : DEFAULT_Q_LIUYI_SETTINGS.scanMode,
    enabledGroupIds,
    enabledCategories: {
      ...DEFAULT_Q_LIUYI_SETTINGS.enabledCategories,
      ...(parsed.enabledCategories ?? {}),
    },
    enabledTriggerTypes: {
      ...DEFAULT_Q_LIUYI_SETTINGS.enabledTriggerTypes,
      ...(parsed.enabledTriggerTypes ?? {}),
    },
    personalizationEnabled:
      parsed.personalizationEnabled ?? DEFAULT_Q_LIUYI_SETTINGS.personalizationEnabled,
    remindersEnabled: parsed.remindersEnabled ?? DEFAULT_Q_LIUYI_SETTINGS.remindersEnabled,
    briefingEnabled: parsed.briefingEnabled ?? DEFAULT_Q_LIUYI_SETTINGS.briefingEnabled,
    showPetNudge: parsed.showPetNudge ?? DEFAULT_Q_LIUYI_SETTINGS.showPetNudge,
  };
}

export function loadQLiuyiSettings() {
  if (typeof window === "undefined") return DEFAULT_Q_LIUYI_SETTINGS;

  try {
    const rawValue = window.localStorage.getItem(Q_LIUYI_SETTINGS_STORAGE_KEY);
    if (!rawValue) return DEFAULT_Q_LIUYI_SETTINGS;
    return normalizeQLiuyiSettings(JSON.parse(rawValue));
  } catch {
    return DEFAULT_Q_LIUYI_SETTINGS;
  }
}

export function storeQLiuyiSettings(settings) {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(
      Q_LIUYI_SETTINGS_STORAGE_KEY,
      JSON.stringify(normalizeQLiuyiSettings(settings)),
    );
  } catch {
    // Demo-only local settings: ignore storage failures.
  }
}

export function isQLiuyiActive(settings) {
  const normalized = normalizeQLiuyiSettings(settings);
  if (!normalized.enabled) return false;
  if (!normalized.pausedUntil) return true;

  const pausedUntilTime = new Date(normalized.pausedUntil).getTime();
  if (!Number.isFinite(pausedUntilTime)) return true;
  return pausedUntilTime <= Date.now();
}

export function scanModeLabel(settings) {
  const normalized = normalizeQLiuyiSettings(settings);
  return SCAN_MODE_OPTIONS.find((option) => option.id === normalized.scanMode)?.label ?? "智能留意";
}

export function enabledGroupCount(settings) {
  return normalizeQLiuyiSettings(settings).enabledGroupIds.length;
}

export function filterSummaryBlocksBySettings(blocks, settings) {
  const normalized = normalizeQLiuyiSettings(settings);
  if (!isQLiuyiActive(normalized)) return [];

  return blocks.filter((block) => {
    if (!normalized.enabledGroupIds.includes(block.groupId)) return false;
    if (block.specialAttention) return true;

    const category = getSummaryBlockCategory(block);
    if (category && normalized.enabledCategories[category] === false) {
      return false;
    }

    if (
      block.triggerType &&
      normalized.enabledTriggerTypes[block.triggerType] === false
    ) {
      return false;
    }

    return true;
  });
}
