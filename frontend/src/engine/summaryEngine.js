/**
 * Summary Engine — pure frontend simulation.
 * Scans gameInternMessages to produce Summary Blocks via:
 *   1. Time-window segmentation (≥5 min gap)
 *   2. Lightweight trigger scanning (@me, files, DDL, signup)
 *   3. Priority scoring
 */
import {
  feedbackOptionForRecord,
  feedbackValueOf,
  normalizeFeedbackRecord,
} from "./summaryFeedbackOptions.js";

const TRIGGER_WEIGHTS = {
  "at-me": 40,
  "file-upload": 25,
  "ddl-mention": 30,
  signup: 15,
};

const DDL_PATTERN =
  /周[一二三四五六日]|[明后]天|之前|截止|deadline|提交|汇报|预演/i;
const AT_ME_PATTERN = /@我/;
const AT_ALL_PATTERN = /@所有人|@全体/;
const SIGNUP_PATTERN = /缺人|报名|招募|谁能来/;

function minutesOf(time) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function detectTriggers(message, index) {
  const triggers = [];
  if (message.type === "file") {
    triggers.push({ type: "file-upload", messageIdx: index, label: message.text });
  }
  if (AT_ME_PATTERN.test(message.text)) {
    triggers.push({ type: "at-me", messageIdx: index, label: `${message.sender} @我` });
  } else if (AT_ALL_PATTERN.test(message.text)) {
    triggers.push({ type: "at-me", messageIdx: index, label: `${message.sender} @所有人` });
  }
  if (DDL_PATTERN.test(message.text)) {
    triggers.push({ type: "ddl-mention", messageIdx: index, label: message.text.slice(0, 30) });
  }
  if (SIGNUP_PATTERN.test(message.text)) {
    triggers.push({ type: "signup", messageIdx: index, label: message.text.slice(0, 30) });
  }
  return triggers;
}

function scoreBlock(triggers, messageCount) {
  let score = 0;
  const seen = new Set();
  for (const t of triggers) {
    score += TRIGGER_WEIGHTS[t.type] ?? 0;
    seen.add(t.type);
  }
  // density bonus: up to 20 points for large conversations
  score += Math.min(20, Math.floor(messageCount / 5));
  // direct @me bonus
  if (triggers.some((t) => t.type === "at-me" && /@我/.test(t.label))) {
    score += 15;
  }
  return Math.min(100, score);
}

export function priorityOf(score) {
  if (score >= 90) return "high";
  if (score >= 80) return "medium";
  return "low";
}

const HEADLINE_MAX_CHARS = 18;
const BRIEF_MAX_CHARS = 42;
export const SUMMARY_IMPORTANCE_VERSION = "q-liuyi-selection-v4";
const USER_VALUE_TRIGGER_TYPES = new Set([
  "at-me",
  "ddl-mention",
  "file-upload",
  "id-collection",
  "schedule",
  "vote",
  "weather",
  "faq-repeat",
]);
const USER_VALUE_PATTERN =
  /@我|@所有人|@全体|截止|倒计时|通道关闭|上传|指南|清单|收集|身份证|集合|出发|预演|正式汇报|查寝|停水|来水|必须|要求|请大家|最终方案|最终A|确认方案|分工表|负责人|主导/;
const LOW_VALUE_PATTERN =
  /技术互助|API报错|接口调用|token|key|重试|报错|debug|调试|跑通|设计稿|进度焦虑|闲聊|吐槽|围观|面试细节|选题讨论/;
export const Q_LIUYI_SUMMARY_CATEGORIES = {
  activity: "activity",
  mention: "mention",
  topic: "topic",
};
export const BRIEFING_TAG_PRIORITY = ["special", "mention", "activity", "topic"];
const SUMMARY_CATEGORY_ALIASES = {
  "@提醒": "mention",
  "@我": "mention",
  "@所有人": "mention",
  at_me: "mention",
  atme: "mention",
  mention: "mention",
  mentions: "mention",
  提到你: "mention",
  提到我: "mention",
  话题: "topic",
  新话题: "topic",
  topic: "topic",
  topics: "topic",
  new_topic: "topic",
  newtopic: "topic",
  activity: "activity",
  event: "activity",
  schedule: "activity",
  meetup: "activity",
  appointment: "activity",
  活动: "activity",
  活动安排: "activity",
  约局: "activity",
  约局活动: "activity",
  "约局/活动": "activity",
};
const SUMMARY_Q_IMPORTANCE_TRUE = new Set([
  "1",
  "true",
  "yes",
  "y",
  "important",
  "highlight",
  "selected",
  "include",
  "brief",
  "q",
  "入选",
  "重要",
  "简报",
  "进入简报",
]);
const SUMMARY_Q_IMPORTANCE_FALSE = new Set([
  "0",
  "false",
  "no",
  "n",
  "other",
  "timeline",
  "normal",
  "ignore",
  "unimportant",
  "exclude",
  "muted",
  "灰色",
  "普通",
  "时间线",
  "不入选",
  "不重要",
  "不进简报",
]);
const SUMMARY_ACTIVITY_TRIGGER_TYPES = new Set([
  "schedule",
  "vote",
  "weather",
  "signup",
]);
const SUMMARY_ACTIVITY_PATTERN =
  /约局|开黑|五排|王者|瓦罗兰特|Valorant|打瓦|集合|出发|行程|登山|黄山|地点投票|活动安排|周末出行|预演|今晚.*(来|打|开|局)|明晚.*(来|打|开|局)|明天.*(来|打|开|局)|后天.*(来|打|开|局)|聚餐|烤肉|火锅|旅行|住宿/;
const SUMMARY_DIRECT_MENTION_PATTERN =
  /@我|@你|点名我|提到我|让我|需要我|等我|我负责|我主导|需要你|等你|你负责|你主导/;
const SUMMARY_ALL_MEMBER_NOTICE_PATTERN =
  /@所有人|@全体|全员|所有人|大家注意|统一说一下|统一通知|重要提醒|重要通知|要求大家|请大家|提醒大家|提醒所有人|需要大家/;
const SUMMARY_REQUIRED_ALL_MEMBER_PATTERN =
  /截止|倒计时|通道关闭|提交|报名表|审核结果|查看邮箱|没收到邮件|上传|群文件|FAQ|指南|清单|格式|命名|共享文档|更新.*文档|进度|收集|身份证|私发|查寝|停水|来水|接水|必须|务必|别忘了|请务必|负责人|分工表|主导|milestone|预演|正式汇报|最后一天|最后一小时|还有不到|距离.*截止/;
const SUMMARY_LOW_VALUE_ALL_MEMBER_PATTERN =
  /别刷屏|不要再发|静音|休息|早点睡|睡觉|睡了|别聊|别吵|太吵|少发|明早再看|明天再看|重新看一遍|装睡|假装睡觉|晚安|低优先级|尾声|水群|刷屏/;
const SUMMARY_CONCRETE_ACTIVITY_PATTERN =
  /约局|开黑|五排|王者|瓦罗兰特|Valorant|打瓦|集合|出发|行程|登山|地点投票|活动安排|周末出行|今晚|明晚|明天|后天|周[一二三四五六日]|4月|5月|聚餐|约饭|烤肉|火锅|旅行|住宿|订房|名单|分队|候场|继续|最终方案|分工/;

function cleanDisplayText(value) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .replace(/[“”"]/g, "")
    .trim();
}

function firstReadableSentence(value) {
  const text = cleanDisplayText(value);
  if (!text) return "";

  const [sentence] = text.split(/(?<=[。！？!?；;])/);
  return cleanDisplayText(sentence || text);
}

function clampDisplayText(value, maxChars) {
  const text = cleanDisplayText(value);
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars - 1)}…`;
}

function fallbackHeadline(block) {
  const title = cleanDisplayText(block.headline ?? block.title);
  const firstPart = title.split(/\s*[+＋]\s*|：|:/)[0] || title;
  return clampDisplayText(firstPart, HEADLINE_MAX_CHARS);
}

function fallbackBrief(block) {
  const brief = cleanDisplayText(block.brief ?? block.summary);
  return clampDisplayText(firstReadableSentence(brief || block.title), BRIEF_MAX_CHARS);
}

function blockImportanceText(block) {
  return [
    block.title,
    block.summary,
    block.headline,
    block.brief,
    block.triggerType,
    ...(block.triggers ?? []).map((trigger) => `${trigger.type} ${trigger.label}`),
  ]
    .filter(Boolean)
    .join(" ");
}

export function normalizeSummaryCategory(value) {
  const normalized = String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s\-]+/g, "_")
    .replace(/[（）()]/g, "")
    .replace(/[／]/g, "/");

  return SUMMARY_CATEGORY_ALIASES[normalized] ?? null;
}

function normalizeQImportanceFlag(value) {
  if (typeof value === "boolean") return value;
  if (value == null) return null;

  const normalized = String(value)
    .trim()
    .toLowerCase()
    .replace(/[\s\-]+/g, "_")
    .replace(/[（）()]/g, "");

  if (SUMMARY_Q_IMPORTANCE_TRUE.has(normalized)) return true;
  if (SUMMARY_Q_IMPORTANCE_FALSE.has(normalized)) return false;
  return null;
}

function explicitQImportanceFlag(block) {
  const candidates = [
    block?.qImportance,
    block?.qLiuyiImportance,
    block?.qRadarImportance,
    block?.qSelected,
    block?.qLiuyiSelected,
    block?.qRadarSelected,
    block?.includeInQLiuyi,
    block?.includeInQRadar,
    block?.qBrief,
  ];

  for (const candidate of candidates) {
    const normalized = normalizeQImportanceFlag(candidate);
    if (normalized !== null) return normalized;
  }

  return null;
}

function summarySelectionSignals(block) {
  const text = blockImportanceText(block);
  const hasDirectMention = SUMMARY_DIRECT_MENTION_PATTERN.test(text);
  const hasAllMemberNotice = SUMMARY_ALL_MEMBER_NOTICE_PATTERN.test(text);
  const hasNoticeTrigger =
    block?.triggerType === "at-me" ||
    (block?.triggers ?? []).some((trigger) => trigger.type === "at-me");
  const hasRequiredAllMemberAction =
    (hasAllMemberNotice || hasNoticeTrigger) &&
    SUMMARY_REQUIRED_ALL_MEMBER_PATTERN.test(text);
  const hasLowValueAllMemberAction =
    hasAllMemberNotice && SUMMARY_LOW_VALUE_ALL_MEMBER_PATTERN.test(text);
  const hasConcreteActivity =
    SUMMARY_ACTIVITY_TRIGGER_TYPES.has(block?.triggerType) ||
    (block?.triggers ?? []).some((trigger) =>
      SUMMARY_ACTIVITY_TRIGGER_TYPES.has(trigger.type)
    ) ||
    SUMMARY_ACTIVITY_PATTERN.test(text);

  return {
    hasAllMemberNotice,
    hasConcreteActivity,
    hasDirectMention,
    hasLowValueAllMemberAction,
    hasRequiredAllMemberAction,
    text,
  };
}

export function classifySummaryBlockCategory(block) {
  const text = blockImportanceText(block);
  const hasDirectMention = SUMMARY_DIRECT_MENTION_PATTERN.test(text);
  const hasAllMemberNotice = SUMMARY_ALL_MEMBER_NOTICE_PATTERN.test(text);
  const hasNoticeTrigger =
    block.triggerType === "at-me" ||
    (block.triggers ?? []).some((trigger) => trigger.type === "at-me");
  const hasRequiredAllMemberAction =
    (hasAllMemberNotice || hasNoticeTrigger) &&
    SUMMARY_REQUIRED_ALL_MEMBER_PATTERN.test(text);
  const hasLowValueAllMemberAction =
    hasAllMemberNotice && SUMMARY_LOW_VALUE_ALL_MEMBER_PATTERN.test(text);

  if (hasDirectMention || hasRequiredAllMemberAction) {
    return Q_LIUYI_SUMMARY_CATEGORIES.mention;
  }

  if (
    SUMMARY_ACTIVITY_TRIGGER_TYPES.has(block.triggerType) ||
    SUMMARY_ACTIVITY_PATTERN.test(text)
  ) {
    return Q_LIUYI_SUMMARY_CATEGORIES.activity;
  }

  if (hasLowValueAllMemberAction) {
    return Q_LIUYI_SUMMARY_CATEGORIES.topic;
  }

  return Q_LIUYI_SUMMARY_CATEGORIES.topic;
}

export function getSummaryBlockCategory(block) {
  return (
    normalizeSummaryCategory(block?.qCategory) ||
    normalizeSummaryCategory(block?.category) ||
    normalizeSummaryCategory(block?.qLiuyiCategory) ||
    classifySummaryBlockCategory(block)
  );
}

export function isSummaryBlockQImportant(block) {
  if (!block) return false;
  const feedbackRecord = normalizeFeedbackRecord(block.feedback);
  if (feedbackRecord?.value === "dismissed" || feedbackRecord?.reason === "expired") {
    return false;
  }
  if (block.specialAttention) return true;
  if (block.mutedByPreference && feedbackRecord?.value !== "positive") return false;

  const explicitFlag = explicitQImportanceFlag(block);
  const category = getSummaryBlockCategory(block);
  const score = clampScore(block.score ?? block.baseScore ?? 0);
  const hasValueSignal = hasUserValueSignal(block);
  const {
    hasConcreteActivity,
    hasDirectMention,
    hasLowValueAllMemberAction,
    hasRequiredAllMemberAction,
    text,
  } = summarySelectionSignals(block);
  const isLowValue =
    hasLowValueAllMemberAction ||
    (LOW_VALUE_PATTERN.test(text) && !hasValueSignal) ||
    (block.triggerType === "quiet-window" && score < 50 && !hasValueSignal);

  if (feedbackRecord?.value === "positive") return true;
  if (explicitFlag !== null) return explicitFlag;
  if (isLowValue) return false;

  if (category === Q_LIUYI_SUMMARY_CATEGORIES.mention) {
    return hasDirectMention || hasRequiredAllMemberAction || (hasValueSignal && score >= 82) || score >= 90;
  }

  if (category === Q_LIUYI_SUMMARY_CATEGORIES.activity) {
    return (
      hasConcreteActivity &&
      score >= 70 &&
      (SUMMARY_CONCRETE_ACTIVITY_PATTERN.test(text) || score >= 84)
    );
  }

  return (hasValueSignal && score >= 70) || score >= 88;
}

export function getSummaryBlockQCategory(block) {
  return isSummaryBlockQImportant(block) ? getSummaryBlockCategory(block) : null;
}

export function getBlockBriefingTagId(block) {
  if (block?.specialAttention) return "special";
  return getSummaryBlockQCategory(block);
}

export function usesSummaryDismissFeedback(block) {
  if (!block) return false;
  return !isSummaryBlockQImportant(block);
}

function hasUserValueSignal(block) {
  if (USER_VALUE_TRIGGER_TYPES.has(block.triggerType)) return true;
  if ((block.triggers ?? []).some((trigger) => USER_VALUE_TRIGGER_TYPES.has(trigger.type))) {
    return true;
  }
  return USER_VALUE_PATTERN.test(blockImportanceText(block));
}

function calibratedSummaryScore(block) {
  const score = clampScore(block.baseScore ?? block.score ?? 0);
  const text = blockImportanceText(block);
  const hasValueSignal = hasUserValueSignal(block);

  if (LOW_VALUE_PATTERN.test(text) && !hasValueSignal) {
    return Math.min(score, 45);
  }

  if (block.triggerType === "quiet-window" && !hasValueSignal) {
    return Math.min(score, 49);
  }

  if (block.triggerType === "batch" && !hasValueSignal) {
    return Math.min(score, 69);
  }

  return score;
}

export function prepareSummaryBlockForDisplay(block) {
  const headline = fallbackHeadline(block);
  const brief = fallbackBrief(block);
  const fullSummary = cleanDisplayText(block.fullSummary ?? block.summary ?? block.brief);
  const score = calibratedSummaryScore(block);
  const qCategory = getSummaryBlockCategory(block);
  const displayBlock = {
    ...block,
    baseScore: score,
    headline,
    brief,
    fullSummary,
    priority: priorityOf(score),
    qCategory,
    score,
    title: headline,
    summary: brief,
  };
  const qLiuyiImportant = isSummaryBlockQImportant(displayBlock);

  return {
    ...displayBlock,
    qLiuyiImportant,
  };
}

export function prepareSummaryBlocksForDisplay(blocks = []) {
  return blocks.map(prepareSummaryBlockForDisplay);
}

const TOPIC_PATTERNS = [
  ["报名", /报名|报名表|报名通道/],
  ["组队", /组队|缺人|队伍|队员|跨校/],
  ["作品提交", /作品|初赛|提交|截止|系统/],
  ["文件格式", /格式|命名|PDF|Word|MP4|PPT|视频|文件/],
  ["文件大小", /大小|容量|500M|不超过|上限/],
  ["时间节点", /今天|明天|周[一二三四五六日]|截止|之前|倒计时|时间节点/],
  ["实习", /实习|面试|公司|暑假|作品集/],
  ["游戏开发", /Unity|ECS|DOD|OOP|shader|minigame|demo|bug/],
  ["出行", /黄山|宏村|温泉|集合|出发|行程|登山/],
  ["活动", /瓦|王者|LOL|开黑|五排|大乱斗|游戏/],
  ["生活提醒", /停水|来水|接水|查寝|公告/],
];

function clampScore(score) {
  return Math.max(0, Math.min(100, Math.round(score)));
}

function blockText(block) {
  return [
    block.title,
    block.summary,
    block.headline,
    block.brief,
    block.fullSummary,
    block.qCategory,
    block.triggerType,
    ...(block.triggers ?? []).map((trigger) => `${trigger.type} ${trigger.label}`),
  ]
    .filter(Boolean)
    .join(" ");
}

function topicSetForBlock(block) {
  const text = blockText(block);
  const topics = new Set();
  if (block.triggerType) topics.add(`trigger:${block.triggerType}`);
  for (const trigger of block.triggers ?? []) {
    if (trigger.type) topics.add(`trigger:${trigger.type}`);
  }
  for (const [topic, pattern] of TOPIC_PATTERNS) {
    if (pattern.test(text)) topics.add(`topic:${topic}`);
  }
  return topics;
}

function preferenceSetForBlock(block) {
  const preferences = topicSetForBlock(block);
  const text = blockText(block);
  const category = getSummaryBlockCategory(block);

  if (category === Q_LIUYI_SUMMARY_CATEGORIES.activity) {
    preferences.add("category:activity");
  }

  if (/文件|文档|PDF|Word|Excel|xlsx|表格|指南|清单|FAQ|群文件|上传文件/.test(text)) {
    preferences.add("topic:文档文件");
  }

  if (preferences.size === 0 && category) {
    preferences.add(`category:${category}`);
  }

  return preferences;
}

function sharesRejectedPreference(source, block) {
  if (!source || !block) return false;
  if (source.id === block.id) return true;

  const sourcePreferences = preferenceSetForBlock(source);
  const blockPreferences = preferenceSetForBlock(block);
  for (const preference of sourcePreferences) {
    if (blockPreferences.has(preference)) return true;
  }

  return topicSimilarity(source, block) >= 3.5;
}

function topicSimilarity(a, b) {
  const aTopics = topicSetForBlock(a);
  const bTopics = topicSetForBlock(b);
  let score = 0;

  for (const topic of aTopics) {
    if (!bTopics.has(topic)) continue;
    score += topic.startsWith("trigger:") ? 1.2 : 2;
  }

  if (a.groupId === b.groupId) score += 0.6;
  if (a.id === b.id) score += 3;
  return score;
}

function feedbackDirection(record) {
  const value = feedbackValueOf(record);
  if (value === "positive") return 1;
  if (value === "negative") return -1;
  return 0;
}

function scoreDeltaForFeedback(record, sourceBlock, targetBlock) {
  const value = feedbackValueOf(record);
  if (!value || value === "dismissed") return 0;

  const option = feedbackOptionForRecord(record);

  if (sourceBlock.id === targetBlock.id) {
    if (record.reason === "expired") return -60;
    return option?.scoreDelta ?? feedbackDirection(record) * 12;
  }

  const direction = feedbackDirection(record);
  if (!direction) return 0;

  if (record.scope === "group" && sourceBlock.groupId === targetBlock.groupId) {
    return direction * 10;
  }

  if (record.scope === "category") {
    const sourceCategory = option?.targetCategory ?? getSummaryBlockCategory(sourceBlock);
    if (sourceCategory && getSummaryBlockCategory(targetBlock) === sourceCategory) {
      return direction * 8;
    }
  }

  if (record.scope === "topic" && topicSimilarity(sourceBlock, targetBlock) >= 3.5) {
    return direction * 7;
  }

  return 0;
}

export function applySummaryFeedback(blocks, feedbackByBlockId = {}) {
  const normalizedFeedback = Object.fromEntries(
    Object.entries(feedbackByBlockId)
      .map(([blockId, record]) => [blockId, normalizeFeedbackRecord(record)])
      .filter(([, record]) => record),
  );
  const feedbackEntries = Object.entries(normalizedFeedback);
  const blocksById = new Map(blocks.map((block) => [block.id, block]));

  if (feedbackEntries.length === 0) {
    return blocks.map((block) => {
      const nextBlock = {
        ...block,
        baseScore: block.baseScore ?? block.score,
        feedback: undefined,
        mutedByPreference: false,
        preferenceExplanations: [],
      };

      return {
        ...nextBlock,
        qLiuyiImportant: isSummaryBlockQImportant(nextBlock),
      };
    });
  }

  return blocks.map((block) => {
    const baseScore = block.baseScore ?? block.score;
    let delta = 0;
    const explanations = [];

    for (const [sourceId, record] of feedbackEntries) {
      const sourceBlock = blocksById.get(sourceId);
      if (!sourceBlock) continue;

      const oneDelta = scoreDeltaForFeedback(record, sourceBlock, block);
      delta += oneDelta;

      if (oneDelta !== 0 && sourceBlock.id !== block.id) {
        explanations.push({
          sourceId,
          reason: record.reason,
          scope: record.scope,
          delta: oneDelta,
        });
      }
    }

    const score = clampScore(baseScore + delta);
    explanations.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
    const feedback = normalizedFeedback[block.id];
    const isRemovedByFeedback =
      feedback?.value === "dismissed" || feedback?.reason === "expired";
    const nextBlock = {
      ...block,
      baseScore,
      feedback,
      mutedByPreference:
        isRemovedByFeedback || (delta < 0 && score < 55 && feedback?.value !== "positive"),
      preferenceExplanations: explanations,
      priority: priorityOf(score),
      score,
    };

    return {
      ...nextBlock,
      qLiuyiImportant: isSummaryBlockQImportant(nextBlock),
    };
  });
}

function dominantTrigger(triggers) {
  if (triggers.some((t) => t.type === "at-me")) return "at-me";
  if (triggers.some((t) => t.type === "file-upload")) return "file-upload";
  if (triggers.some((t) => t.type === "ddl-mention")) return "ddl-mention";
  if (triggers.some((t) => t.type === "signup")) return "signup";
  return "quiet-window";
}

/**
 * Generate summary blocks from a flat message array.
 * @param {Array} messages — gameInternMessages format: { id, time, sender, text, type }
 * @param {string} groupId
 * @param {string} groupName
 * @returns {Array} Summary blocks
 */
export function generateSummaryBlocks(
  messages,
  groupId = "group-intern",
  groupName = "FDU游戏实习/交流群",
  feedbackByBlockId = {},
) {
  if (!messages.length) return [];

  // Step 1: segment by ≥5 min gaps
  const segments = [];
  let seg = { start: 0 };

  for (let i = 1; i < messages.length; i++) {
    const gap = minutesOf(messages[i].time) - minutesOf(messages[i - 1].time);
    if (gap >= 5) {
      seg.end = i - 1;
      segments.push(seg);
      seg = { start: i };
    }
  }
  seg.end = messages.length - 1;
  segments.push(seg);

  // Step 2 & 3: scan triggers + score
  const generatedBlocks = segments.map(({ start, end }) => {
    const allTriggers = [];
    for (let i = start; i <= end; i++) {
      allTriggers.push(...detectTriggers(messages[i], i));
    }
    const count = end - start + 1;
    const score = scoreBlock(allTriggers, count);
    const timeStart = messages[start].time;
    const timeEnd = messages[end].time;

    return {
      id: `${groupId}__${timeStart}-${timeEnd}`,
      groupId,
      groupName,
      timeStart,
      timeEnd,
      triggerType: dominantTrigger(allTriggers),
      priority: priorityOf(score),
      score,
      title: `${timeStart}-${timeEnd} 讨论段（${count}条）`,
      summary: `${messages[start].sender}发起讨论，共${count}条消息。`,
      messageRange: [start, end],
      triggers: allTriggers.slice(0, 5),
      read: false,
    };
  });

  return applySummaryFeedback(generatedBlocks, feedbackByBlockId);
}
