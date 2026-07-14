export const FEEDBACK_OPTIONS = {
  positive: [
    {
      label: "以后多提醒这类",
      reason: "more-like-this",
      scope: "topic",
      scoreDelta: 10,
    },
    {
      label: "这个群优先看",
      reason: "prioritize-group",
      scope: "group",
      scoreDelta: 12,
    },
    {
      label: "这类活动我感兴趣",
      reason: "activity-interest",
      scope: "category",
      scoreDelta: 12,
      targetCategory: "activity",
    },
    {
      label: "这类文件/DDL 很重要",
      reason: "file-ddl-important",
      scope: "trigger",
      scoreDelta: 15,
      targetTriggers: ["file-upload", "ddl-mention", "id-collection"],
    },
  ],
  negative: [
    {
      label: "不是和我有关",
      reason: "not-about-me",
      scope: "item",
      scoreDelta: -18,
    },
    {
      label: "这个群我不想看",
      reason: "mute-group",
      scope: "group",
      scoreDelta: -20,
    },
    {
      label: "这类话题不重要",
      reason: "topic-unimportant",
      scope: "topic",
      scoreDelta: -12,
    },
    {
      label: "AI 理解错了",
      reason: "wrong-understanding",
      scope: "item",
      scoreDelta: -10,
    },
  ],
};

const LEGACY_FEEDBACK = {
  interested: {
    value: "positive",
    reason: "more-like-this",
    scope: "topic",
  },
  "not-interested": {
    value: "negative",
    reason: "topic-unimportant",
    scope: "topic",
  },
  dismissed: {
    value: "dismissed",
    reason: "dismissed",
    scope: "item",
  },
};

const VALID_VALUES = new Set(["positive", "negative", "dismissed"]);

export function feedbackOptionForRecord(record) {
  if (!record?.reason) return null;
  return [...FEEDBACK_OPTIONS.positive, ...FEEDBACK_OPTIONS.negative].find(
    (option) => option.reason === record.reason,
  ) ?? null;
}

export function normalizeFeedbackRecord(value, createdAt = Date.now()) {
  if (typeof value === "string") {
    const legacy = LEGACY_FEEDBACK[value];
    return legacy ? { ...legacy, createdAt } : null;
  }

  if (!value || typeof value !== "object") return null;

  const normalizedValue =
    value.value === "interested"
      ? "positive"
      : value.value === "not-interested"
        ? "negative"
        : value.value;

  if (!VALID_VALUES.has(normalizedValue)) return null;

  const option = feedbackOptionForRecord({
    reason: value.reason,
  });
  const fallback = LEGACY_FEEDBACK[normalizedValue] ?? {};
  const reason =
    normalizedValue === "dismissed"
      ? "dismissed"
      : option?.reason ?? value.reason ?? fallback.reason;
  const scope =
    normalizedValue === "dismissed"
      ? "item"
      : option?.scope ?? value.scope ?? fallback.scope ?? "item";

  if (!reason) return null;

  return {
    value: normalizedValue,
    reason,
    scope,
    createdAt: Number.isFinite(value.createdAt) ? value.createdAt : createdAt,
  };
}

export function feedbackValueOf(record) {
  return normalizeFeedbackRecord(record)?.value ?? null;
}

export function isSameFeedback(a, b) {
  const left = normalizeFeedbackRecord(a);
  const right = normalizeFeedbackRecord(b);
  return Boolean(
    left &&
      right &&
      left.value === right.value &&
      left.reason === right.reason &&
      left.scope === right.scope,
  );
}

export function feedbackToastText(record) {
  const normalized = normalizeFeedbackRecord(record);
  const map = {
    "more-like-this": "已记住：以后多提醒这类内容",
    "prioritize-group": "已记住：这个群会优先展示",
    "activity-interest": "已记住：以后多提醒这类活动",
    "file-ddl-important": "已记住：文件和截止信息会优先提醒",
    "not-about-me": "已记住：这条不会再作为与你强相关展示",
    "mute-group": "已记住：这个群会降低提醒优先级",
    "topic-unimportant": "已记住：以后少提醒这类话题",
    expired: "已标记过期：这条会从重点里移除",
    "wrong-understanding": "已收到：这条会作为理解错误反馈",
    dismissed: "已从重点里移除",
  };

  return map[normalized?.reason] ?? "已更新偏好";
}

export function preferenceExplanationText(block) {
  if (block?.specialAttention?.topic) {
    return "已根据你的偏好为你推荐";
  }

  const explanation = block?.preferenceExplanations?.[0];
  if (!explanation) return "";

  if (explanation.delta > 0) {
    if (explanation.reason === "file-ddl-important") {
      return "因为你关注文件/DDL，已优先展示";
    }
    if (explanation.reason === "prioritize-group") {
      return "因为你把这个群设为优先，已提前展示";
    }
    if (explanation.reason === "activity-interest") {
      return "因为你关注这类活动，已优先展示";
    }
    return "因为你关注过类似内容，已优先展示";
  }

  if (explanation.delta < 0) {
    if (explanation.reason === "mute-group") {
      return "因为你降低了这个群优先级，已减少展示";
    }
    if (explanation.reason === "topic-unimportant") {
      return "因为你标记过类似话题不重要，已降低优先级";
    }
    return "根据你的反馈，已降低这类内容优先级";
  }

  return "";
}
