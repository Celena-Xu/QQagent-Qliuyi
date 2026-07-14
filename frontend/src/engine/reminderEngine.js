export const REMINDER_STORAGE_KEY = "qq-agent-reminders-v1";

const GROUP_MESSAGE_PREFIX = {
  "group-close": "dorm",
  "group-contest": "contest",
  "group-game": "night-game",
  "group-hobby": "hobby",
  "group-intern": "game-intern",
};

export function loadStoredReminders() {
  if (typeof window === "undefined") return {};

  try {
    const rawValue = window.localStorage.getItem(REMINDER_STORAGE_KEY);
    if (!rawValue) return {};
    const parsedValue = JSON.parse(rawValue);
    if (!parsedValue || typeof parsedValue !== "object") return {};
    return parsedValue;
  } catch {
    return {};
  }
}

export function storeReminders(remindersByBlockId) {
  if (typeof window === "undefined") return;

  try {
    if (Object.keys(remindersByBlockId).length === 0) {
      window.localStorage.removeItem(REMINDER_STORAGE_KEY);
      return;
    }

    window.localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(remindersByBlockId));
  } catch {
    // Demo-only local state: ignore storage failures.
  }
}

export function messagePrefixForGroup(groupId) {
  return GROUP_MESSAGE_PREFIX[groupId] ?? "game-intern";
}

export function sourceMessageIdForBlock(block) {
  const prefix = messagePrefixForGroup(block.groupId);
  const start = block.messageRange?.[0] ?? 0;
  return `${prefix}-${start}`;
}

function nextTonight(hour = 20, minute = 0) {
  const date = new Date();
  date.setHours(hour, minute, 0, 0);
  if (date.getTime() <= Date.now()) date.setDate(date.getDate() + 1);
  return date;
}

function nextTomorrowMorning() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(9, 0, 0, 0);
  return date;
}

const SUMMARY_REMINDER_PRESETS = [
  { id: "1s", label: "1秒后（测试用）" },
  { id: "30m", label: "30分钟后" },
  { id: "tonight", label: "今晚20:00" },
  { id: "custom", label: "自定义" },
];

export function remindAtForPreset(presetId) {
  const now = Date.now();
  if (presetId === "1s") return new Date(now + 1000);
  if (presetId === "5s") return new Date(now + 5 * 1000);
  if (presetId === "10m") return new Date(now + 10 * 60 * 1000);
  if (presetId === "30m") return new Date(now + 30 * 60 * 1000);
  if (presetId === "tonight") return nextTonight(20, 0);
  if (presetId === "tomorrow") return nextTomorrowMorning();
  if (presetId === "custom") return new Date(now + 10 * 60 * 1000);
  return new Date(now + 10 * 60 * 1000);
}

export function reminderPresetsForBlock() {
  return SUMMARY_REMINDER_PRESETS;
}

export function titleForReminder(block) {
  return block?.headline ?? block?.title ?? "群聊提醒";
}

export function buildReminderFromBlock(block, presetId) {
  const remindAt = remindAtForPreset(presetId);
  return {
    id: `reminder-${block.id}`,
    blockId: block.id,
    groupId: block.groupId,
    groupName: block.groupName,
    title: titleForReminder(block),
    summary: block.brief ?? block.summary ?? "",
    remindAt: remindAt.toISOString(),
    createdAt: new Date().toISOString(),
    status: "scheduled",
    sourceMessageId: sourceMessageIdForBlock(block),
    presetId,
  };
}

export function isReminderDue(reminder) {
  if (!reminder || reminder.status !== "scheduled") return false;
  return new Date(reminder.remindAt).getTime() <= Date.now();
}

export function formatReminderTime(remindAt) {
  const date = new Date(remindAt);
  return date.toLocaleString("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
