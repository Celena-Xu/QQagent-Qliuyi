const SPECIAL_ATTENTION_PRESETS = [
  {
    groupId: "group-intern",
    label: "游戏策划岗位 JD",
    keywords: ["策划", "JD", "岗位"],
    pattern: /策划|岗位|JD|jd|实习|面试/,
  },
  {
    groupId: "group-contest",
    label: "作品提交格式和截止",
    keywords: ["作品", "提交", "格式", "截止"],
    pattern: /作品|提交|格式|截止|视频|PPT|命名/,
  },
  {
    groupId: "group-hobby",
    label: "黄山集合时间和装备提醒",
    keywords: ["黄山", "集合", "装备", "雨衣", "行程"],
    pattern: /黄山|集合|装备|雨衣|行程|路线/,
  },
  {
    groupId: "group-game",
    label: "五排组队和明晚安排",
    keywords: ["五排", "组队", "明晚", "继续"],
    pattern: /五排|组队|明晚|继续|开黑|上线/,
  },
  {
    groupId: "group-close",
    label: "查寝和停水提醒",
    keywords: ["查寝", "停水", "接水"],
    pattern: /查寝|停水|接水|通知/,
  },
];

const GENERIC_STOPWORDS = new Set([
  "帮我",
  "关注",
  "有关",
  "关于",
  "特别",
  "留意",
  "一下",
  "消息",
  "内容",
  "这个",
  "那个",
]);

function normalizeText(value) {
  return String(value ?? "").replace(/\s+/g, "");
}

function textForBlock(block) {
  return [
    block.title,
    block.summary,
    block.headline,
    block.brief,
    block.fullSummary,
    ...(block.triggers ?? []).map((trigger) => `${trigger.type} ${trigger.label}`),
  ]
    .filter(Boolean)
    .join(" ");
}

function fallbackKeywords(query) {
  const matches = String(query ?? "").match(/[\u4e00-\u9fa5A-Za-z0-9]{2,}/g) ?? [];
  return matches
    .map((item) => item.trim())
    .filter((item) => item && !GENERIC_STOPWORDS.has(item))
    .slice(0, 5);
}

function presetForQuery(groupId, query) {
  return SPECIAL_ATTENTION_PRESETS.find(
    (preset) => preset.groupId === groupId && preset.pattern.test(query),
  );
}

export function createSpecialAttentionRule(groupId, query, createdAt = Date.now()) {
  const preset = presetForQuery(groupId, query);
  const keywords = preset?.keywords ?? fallbackKeywords(query);
  const fallbackLabel = keywords.slice(0, 3).join(" / ") || "这个话题";

  return {
    createdAt,
    groupId,
    id: `${groupId}-${createdAt}`,
    keywords,
    label: preset?.label ?? fallbackLabel,
    query,
  };
}

export function normalizeSpecialAttentionRules(rules = []) {
  return rules
    .filter((rule) => rule?.groupId && Array.isArray(rule.keywords) && rule.keywords.length > 0)
    .map((rule) => ({
      createdAt: Number.isFinite(rule.createdAt) ? rule.createdAt : Date.now(),
      groupId: rule.groupId,
      id: rule.id ?? `${rule.groupId}-${Date.now()}`,
      keywords: rule.keywords.map(String).filter(Boolean),
      label: String(rule.label ?? rule.query ?? "这个话题"),
      query: String(rule.query ?? rule.label ?? ""),
    }));
}

function matchingRuleForBlock(block, rules) {
  const text = normalizeText(textForBlock(block));

  return rules.find((rule) => {
    if (rule.groupId !== block.groupId) return false;
    return rule.keywords.some((keyword) => text.includes(normalizeText(keyword)));
  });
}

export function applySpecialAttentionRules(blocks = [], rules = []) {
  const normalizedRules = normalizeSpecialAttentionRules(rules);

  return blocks.map((block) => {
    const matchingRule = matchingRuleForBlock(block, normalizedRules);
    if (!matchingRule) return block;

    return {
      ...block,
      qImportance: "highlight",
      score: Math.max(block.score ?? 0, 88),
      specialAttention: {
        ...block.specialAttention,
        label: "特别留意",
        ruleId: matchingRule.id,
        topic: matchingRule.label,
      },
    };
  });
}
