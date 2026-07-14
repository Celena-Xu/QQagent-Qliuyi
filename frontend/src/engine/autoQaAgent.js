const API_BASE_URL =
  import.meta.env?.VITE_API_BASE_URL ?? "http://localhost:8787";

const AUTO_QA_SILENT = "__QQ_AGENT_SILENT__";
const AUTO_QA_REQUEST_TIMEOUT_MS = 9000;
const QUESTION_KEYWORDS = [
  "为什么",
  "为啥",
  "为何",
  "啥原因",
  "什么原因",
  "原因",
  "凭什么",
  "什么",
  "啥",
  "干嘛",
  "哪里",
  "哪儿",
  "哪边",
  "哪",
  "何处",
  "怎么",
  "咋",
  "怎样",
  "如何",
  "怎么办",
  "咋办",
  "谁",
  "哪位",
  "哪个人",
  "什么时候",
  "啥时候",
  "何时",
  "哪天",
  "几号",
  "几点",
  "多久",
  "多长时间",
  "多少",
  "几个",
  "几人",
  "几页",
  "几分钟",
  "多大",
  "多远",
  "多长",
  "是否",
  "是不是",
  "有没有",
  "有无",
  "能不能",
  "能否",
  "可不可以",
  "可以吗",
  "可否",
  "行不行",
  "会不会",
  "要不要",
  "需不需要",
  "需要吗",
  "对吗",
  "还是",
  "来着",
  "怎么回事",
  "咋回事",
  "吗",
  "嘛",
  "么",
  "呢",
  "啊",
  "呀",
  "？",
  "?",
];
const STOP_TERMS = new Set([
  "一下",
  "可以",
  "是不是",
  "有没有",
  "请问",
  "我们",
  "你们",
  "这个",
  "那个",
  "这种",
  "那种",
  "就是",
  "要求",
  "现在",
  "刚刚",
  "我",
  "你",
  "他",
  "她",
  "它",
  "自己",
  "这么",
  "那么",
  "这样",
  "那样",
]);

const QUESTION_CUES = {
  why: ["因为", "原因", "所以", "由于", "说是", "这次是", "为了", "反正"],
  what: ["是", "就是", "包括", "可以", "不限制", "建议", "要求", "需要"],
  where: ["在", "到", "去", "集合", "地铁", "东门", "西门", "楼下", "位置", "直达"],
  how: ["先", "用", "通过", "可以", "需要", "检查", "打开", "提交", "准备", "格式", "地铁", "直达", "到", "去"],
  who: ["谁", "我", "你", "他", "她", "负责人", "队长", "组长", "官助", "管理员", "所有人"],
  when: ["时间", "截止", "今天", "明天", "后天", "周一", "周二", "周三", "周四", "周五", "周六", "周日", "上午", "下午", "晚上", "点", "号"],
  count: ["多少", "几个", "几人", "几页", "分钟", "小时", "天", "个", "人", "页", "上限", "以内", "不超过"],
  whether: ["可以", "不可以", "不能", "能", "行", "不行", "需要", "不用", "不需要", "是", "不是", "支持", "允许", "不限制", "截止前", "算", "统一", "要求", "格式", "不打扰", "自己打游戏", "pdf", "word"],
};
const ACKNOWLEDGEMENT_PATTERN = /^(ok|好的|好嘞|收到|明白|谢谢|辛苦了|抱歉|对不起|那就好|我去看看|我马上)/i;
const QUESTION_TERM_PATTERN =
  /周[一二三四五六日]|今天|明天|后天|上午|下午|晚上|五一|\d+点|\d+号|报名表|项目简介|作品集|作品|视频|小程序|插件|硬件|文件格式|文件大小|总大小|大小|容量|上限|500M|不超过|格式|队名|组队|跨校|截止|提交|重交|重新提交|自动回复|邮件|人数|队伍|实习|大二|暑假|公司|面试|项目复盘|复盘|ECS|DOD|OOP|shader|minigame|Unity|分辨率|测试|停水|来水|水管|出发|集合|第一局|第二局|第三局|下一轮|歇一轮|泡面|小北|三十块|上单别送|刀妹|小鱼|楠楠|小糖|栗子|阿璇|赢|输|鲷鱼烧|地铁|十号线|仙女聚会|聚会|男朋友|男友|男票|对象|不打扰|打游戏|唱歌|KTV|泡泡|小果|米米|豆豆|PPT|PDF|Word|DOCX?|MP4|App|Web/gi;
const QUESTION_TERM_STRIP_PATTERN =
  /多长时间|什么时候|啥时候|什么原因|原因是什么|原因是啥|怎么回事|咋回事|为什么|可不可以|需不需要|有没有|行不行|会不会|要不要|能不能|是不是|怎么办|哪个人|哪边|哪里|哪儿|哪位|哪天|几分钟|为啥|为何|啥原因|凭什么|何处|怎样|如何|咋办|何时|几号|几点|多久|多少|几个|几人|几页|多大|多远|多长|是否|有无|能否|可以吗|可否|需要吗|对吗|还是|来着|请问|什么|怎么|干嘛|哪|谁|啥|咋|吗|嘛|么|呢|呀|啊|吧|？|\?/g;
const WEAK_SINGLE_TERMS = new Set(["今天", "明天", "后天", "上午", "下午", "晚上", "今晚", "组队"]);
const TERM_ALIAS_RULES = [
  {
    pattern: /没水|没有水|不出水|水停|停水/,
    terms: ["停水", "水管"],
  },
  {
    pattern: /来水|水来|恢复供水|恢复用水|正常用水|有水/,
    terms: ["水来了", "正常用水", "恢复"],
  },
  {
    pattern: /上交|递交|交(?!流)|提交/,
    terms: ["提交"],
  },
  {
    pattern: /(作品|文件).*提交.*格式|提交.*格式|作品.*格式/,
    terms: ["文件格式", "PPT", "PDF", "MP4"],
  },
  {
    pattern: /(文件|作品|视频|总)?(大小|容量)|大小(最大|多少|要求|限制|上限)/,
    terms: ["文件大小", "总大小", "不超过"],
  },
  {
    pattern: /赢|胜|赢下|拿下/,
    terms: ["赢"],
  },
  {
    pattern: /刀妹.*泡面|泡面.*刀妹|总吃泡面/,
    terms: ["做饭太慢", "泡面三分钟", "十五包泡面"],
  },
  {
    pattern: /输了|输掉|失败/,
    terms: ["输"],
  },
  {
    pattern: /(男朋友|男友|男票|对象).*(唱歌|ktv|聚会)|(唱歌|ktv|聚会).*(男朋友|男友|男票|对象)/i,
    terms: ["男朋友", "KTV", "唱歌", "仙女聚会"],
  },
];

function normalizeText(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}\u4e00-\u9fff]+/gu, " ")
    .trim();
}

function getQuestionType(question) {
  if (/为什么|为啥|为何|啥原因|什么原因|原因|凭什么/.test(question)) return "why";
  if (/什么|啥|干嘛/.test(question)) return "what";
  if (/哪里|哪儿|哪边|何处|在哪|去哪/.test(question)) return "where";
  if (/怎么|咋|怎样|如何|怎么办|咋办|干嘛/.test(question)) return "how";
  if (/谁|哪位|哪个人/.test(question)) return "who";
  if (/什么时候|啥时候|何时|哪天|几号|几点|多久|多长时间/.test(question)) return "when";
  if (/多少|几个|几人|几页|几分钟|多大|多远|多长/.test(question)) return "count";
  if (/是否|是不是|有没有|有无|能不能|能否|可不可以|可以吗|可否|行不行|会不会|要不要|需不需要|需要吗|对吗|还是|来着|吗|呢|[？?]/.test(question)) return "whether";
  return "what";
}

export function hasAutoQaQuestionKeyword(text) {
  return QUESTION_KEYWORDS.some((keyword) => String(text).includes(keyword));
}

function isLikelyQuestionText(text) {
  const value = String(text ?? "");
  return /[？?]/.test(value) || QUESTION_KEYWORDS.some((keyword) => value.includes(keyword));
}

function normalizeQuestionChunk(chunk) {
  let value = String(chunk ?? "")
    .replace(/^(我|你|他|她|它|我们|你们|他们|她们|它们|自己|这个|那个|这种|那种|这么|那么|这样|那样)+/g, "")
    .replace(/^(想问|问下|问问|麻烦|帮我|帮忙|关于|就是|所以|那|这|会|要|需要|能|可以|可否|应该|该|是|有|还有|再问)+/g, "");
  let previous = "";

  while (value && value !== previous) {
    previous = value;
    value = value
      .replace(/(是什么|是啥|什么原因|啥原因|原因是什么|原因是啥|怎么回事|咋回事)$/g, "")
      .replace(/(原因|要求|限制|可以吗|可不可以|能不能|会不会|行不行|要不要|需不需要)$/g, "")
      .replace(/(吗|嘛|么|呢|啊|呀|啦|吧|哦|了|的|是|有)$/g, "");
  }

  return value;
}

function extractQuestionTerms(question) {
  const compactQuestion = normalizeText(question).replace(/\s+/g, "");
  const cleaned = normalizeText(question)
    .replace(QUESTION_TERM_STRIP_PATTERN, " ")
    .trim();
  const chunks = cleaned.match(/[a-z0-9]+|[\u4e00-\u9fff]+/g) ?? [];
  const terms = new Set();

  for (const rule of TERM_ALIAS_RULES) {
    if (rule.pattern.test(compactQuestion)) {
      for (const term of rule.terms) terms.add(term.toLowerCase());
    }
  }

  for (const chunk of chunks) {
    const normalizedChunk = normalizeQuestionChunk(chunk);
    if (!normalizedChunk || STOP_TERMS.has(normalizedChunk)) continue;
    let hasStructuredTerm = false;

    for (const match of normalizedChunk.matchAll(QUESTION_TERM_PATTERN)) {
      const term = match[0].toLowerCase();
      if (!STOP_TERMS.has(term)) {
        terms.add(term);
        hasStructuredTerm = true;
      }
    }

    if (/^[a-z0-9]+$/.test(normalizedChunk)) {
      if (normalizedChunk.length >= 2) terms.add(normalizedChunk);
      continue;
    }

    if (!hasStructuredTerm && normalizedChunk.length >= 2 && normalizedChunk.length <= 10) {
      terms.add(normalizedChunk);
    }
  }

  return [...terms].sort((a, b) => b.length - a.length).slice(0, 16);
}

function getMessageStamp(message) {
  return [message.date, message.time].filter(Boolean).join(" ");
}

function prepareMessages(messages, fallbackPrefix) {
  return messages
    .map((message, index) => ({
      id: message.id ?? `${fallbackPrefix}-${index}`,
      index,
      sender: message.sender ?? "",
      stamp: getMessageStamp(message),
      text: message.text ?? "",
      type: message.type ?? "text",
    }))
    .filter((message) => message.text.trim());
}

function scoreRecord({ record, previous, next, terms, questionType }) {
  const text = normalizeText(record.text);
  const sender = normalizeText(record.sender);
  const windowText = normalizeText(
    [previous?.text, record.text, next?.text].filter(Boolean).join(" "),
  );
  const cues = QUESTION_CUES[questionType] ?? [];
  let score = 0;
  let termScore = 0;

  for (const term of terms) {
    if (text.includes(term)) termScore += Math.min(8, term.length * 2);
    if (sender.includes(term)) termScore += 2;
    if (!text.includes(term) && windowText.includes(term)) termScore += Math.min(4, term.length);
  }

  if (termScore <= 0) return 0;
  score += termScore;

  for (const cue of cues) {
    if (text.includes(cue)) score += 2.5;
    else if (windowText.includes(cue)) score += 1;
  }

  if (!hasAutoQaQuestionKeyword(record.text)) score += 0.6;
  score += Math.min(1.4, record.index / 400);

  return score;
}

function countTermCoverage({ record, previous, next, terms }) {
  const text = normalizeText(
    [previous?.text, record.sender, record.text, next?.text].filter(Boolean).join(" "),
  );

  return terms.filter((term) => text.includes(term)).length;
}

function hasSpecificEvidence({ coverage, record, previous, next, terms }) {
  if (terms.length <= 1) return coverage >= 1;

  const text = normalizeText(
    [previous?.text, record.sender, record.text, next?.text].filter(Boolean).join(" "),
  );
  const hasLongPhrase = terms.some((term) => term.length >= 4 && text.includes(term));
  return coverage >= 2 || hasLongPhrase;
}

function scoreAnswerCues(record, questionType) {
  const text = normalizeText(record.text);
  const cues = QUESTION_CUES[questionType] ?? [];
  return cues.reduce((score, cue) => score + (text.includes(cue) ? 1 : 0), 0);
}

function scoreTermMatches(text, terms, weight = 1) {
  return terms.reduce((score, term) => {
    if (!term || !text.includes(term)) return score;
    return score + Math.min(10, Math.max(2, term.length * 2)) * weight;
  }, 0);
}

function scoreAnswerAnchor({ records, index, bestIndex, questionType, questionTerms, answerTerms = [] }) {
  const record = records[index];
  const previous = records[index - 1];
  const text = normalizeText(record.text);
  const sender = normalizeText(record.sender);
  const questionLike = isLikelyQuestionText(record.text);
  const hasAnswerTerms = answerTerms.length > 0;
  const questionTermWeight = hasAnswerTerms ? 0.22 : 0.85;
  const questionPenalty = hasAnswerTerms ? 42 : 12;
  const answerTermScore = scoreTermMatches(text, answerTerms, 3.4);
  const questionTermScore = scoreTermMatches(text, questionTerms, questionTermWeight);
  const cueScore = scoreAnswerCues(record, questionType) * 3.2;
  let score = 0;

  if (hasAnswerTerms && answerTermScore <= 0) return Number.NEGATIVE_INFINITY;
  if (!hasAnswerTerms && questionTermScore <= 0 && cueScore <= 0) {
    return Number.NEGATIVE_INFINITY;
  }

  score += questionTermScore;
  score += answerTermScore;
  score += cueScore;

  if (previous && isLikelyQuestionText(previous.text) && !questionLike) score += 5;
  if (/官助|管理员|老师|负责人|队长|组长|助理/.test(sender)) score += 1.4;
  if (ACKNOWLEDGEMENT_PATTERN.test(String(record.text).trim())) score -= 8;
  if (questionLike) score -= questionPenalty;
  score -= Math.min(2.5, Math.abs(index - bestIndex) * 0.12);

  return score;
}

function chooseAnchorIndex(records, bestIndex, questionType, questionTerms, answerTerms = []) {
  if (!["why", "where", "how", "who", "when", "count", "whether"].includes(questionType)) {
    return bestIndex;
  }

  const hasAnswerTerms = answerTerms.length > 0;
  const start = hasAnswerTerms ? 0 : Math.max(0, bestIndex - 3);
  const end = hasAnswerTerms ? records.length - 1 : Math.min(records.length - 1, bestIndex + 12);
  let anchorIndex = bestIndex;
  let anchorScore = scoreAnswerAnchor({
    answerTerms,
    bestIndex,
    index: bestIndex,
    questionTerms,
    questionType,
    records,
  });

  for (let index = start; index <= end; index += 1) {
    const score = scoreAnswerAnchor({
      answerTerms,
      bestIndex,
      index,
      questionTerms,
      questionType,
      records,
    });

    if (score > anchorScore) {
      anchorIndex = index;
      anchorScore = score;
    }
  }

  return anchorIndex;
}

function buildEvidence(records, bestIndex) {
  const start = Math.max(0, bestIndex - 1);
  const end = Math.min(records.length - 1, bestIndex + 3);
  return records.slice(start, end + 1);
}

function ensureSentencePunctuation(text) {
  const value = String(text ?? "").trim();
  if (!value) return "";
  return /[。！？!?]$/.test(value) ? value : `${value}。`;
}

function selectFallbackAnswerRecord(evidence, question) {
  const questionType = getQuestionType(question);
  const terms = evidence?.terms ?? [];
  const messages = evidence?.messages ?? [];
  const evidenceText = normalizeText(messages.map((message) => message.text).join(" "));
  const hasTermInEvidenceWindow = terms.some((term) => evidenceText.includes(term));
  const senderTerms = terms.filter((term) =>
    messages.some((message) => normalizeText(message.sender).includes(term)),
  );
  if (!messages.length || (!hasTermInEvidenceWindow && (evidence?.score ?? 0) < 8)) return null;

  const cues = QUESTION_CUES[questionType] ?? [];
  const scored = messages
    .map((message, index) => {
      const text = normalizeText(message.text);
      const sender = normalizeText(message.sender);
      const previous = messages[index - 1];
      const questionLike = isLikelyQuestionText(message.text);
      let score = scoreTermMatches(text, terms, 0.35);
      const senderMatched = senderTerms.some((term) => sender.includes(term));
      score += scoreTermMatches(sender, terms, 0.8);

      if (!questionLike) {
        for (const cue of cues) {
          if (text.includes(cue)) score += 4;
        }
      }

      if (senderTerms.length > 0 && !senderMatched) score -= 5;
      if (previous && isLikelyQuestionText(previous.text) && !questionLike) {
        score += senderTerms.length > 0 ? 2.5 : 6;
      }
      if (!questionLike) score += 2;
      if (ACKNOWLEDGEMENT_PATTERN.test(String(message.text).trim())) score -= 12;
      if (questionLike) score -= 7;
      if (message.text.trim().length < 3) score -= 4;

      return { message, score };
    })
    .sort((a, b) => b.score - a.score);

  const best = scored[0];
  if (!best || best.score < 2.5 || ACKNOWLEDGEMENT_PATTERN.test(String(best.message.text).trim())) {
    return null;
  }

  return best.message;
}

export function createAutoQaFallbackSuggestion({ evidence, question, threadId }) {
  const answerRecord = selectFallbackAnswerRecord(evidence, question);
  if (!answerRecord) return null;

  const answer = ensureSentencePunctuation(answerRecord.text);
  if (!answer) return null;

  return {
    answer,
    anchorMessageId: answerRecord.id ?? evidence.anchorMessageId,
    evidence,
    id: `auto-qa-fallback-${threadId}-${Date.now()}`,
  };
}

export function findAutoQaEvidence({ question, messages, fallbackPrefix }) {
  if (!hasAutoQaQuestionKeyword(question)) return null;

  const terms = extractQuestionTerms(question);
  if (terms.length === 0) return null;
  if (terms.length === 1 && WEAK_SINGLE_TERMS.has(terms[0])) return null;

  const records = prepareMessages(messages, fallbackPrefix);
  if (records.length === 0) return null;

  const questionType = getQuestionType(question);
  const ranked = records
    .map((record, index) => {
      const previous = records[index - 1];
      const next = records[index + 1];
      const coverage = countTermCoverage({
        next,
        previous,
        record,
        terms,
      });
      return {
        coverage,
        index,
        record,
        score: scoreRecord({
          next,
          previous,
          record,
          terms,
          questionType,
        }),
      };
    })
    .filter(({ coverage, index, record }) =>
      hasSpecificEvidence({
        coverage,
        next: records[index + 1],
        previous: records[index - 1],
        record,
        terms,
      }),
    )
    .sort((a, b) => b.score - a.score);

  const best = ranked[0];
  if (!best || best.score < 3.5) return null;

  const anchorIndex = chooseAnchorIndex(records, best.index, questionType, terms);
  const evidenceMessages = buildEvidence(records, anchorIndex);
  return {
    anchorMessageId: records[anchorIndex].id,
    messages: evidenceMessages,
    score: best.score,
    terms,
  };
}

function chooseAnswerAnchorId({ answer, fallbackPrefix, messages, question, fallbackAnchorId }) {
  const records = prepareMessages(messages, fallbackPrefix);
  if (records.length === 0) return fallbackAnchorId;

  const questionTerms = extractQuestionTerms(question);
  const answerTerms = extractQuestionTerms(answer);
  if (answerTerms.length === 0) return fallbackAnchorId;

  const questionType = getQuestionType(question);
  const fallbackIndex = Math.max(
    0,
    records.findIndex((record) => record.id === fallbackAnchorId),
  );
  const anchorIndex = chooseAnchorIndex(
    records,
    fallbackIndex,
    questionType,
    questionTerms,
    answerTerms,
  );

  return records[anchorIndex]?.id ?? fallbackAnchorId;
}

function formatMessagesForContext(messages) {
  return prepareMessages(messages, "message")
    .slice(-120)
    .map((message) => {
      const stamp = message.stamp ? `[${message.stamp}] ` : "";
      return `${stamp}${message.sender}: ${message.text}`;
    })
    .join("\n");
}

function formatEvidence(evidence) {
  return evidence.messages
    .map((message) => {
      const stamp = message.stamp ? `[${message.stamp}] ` : "";
      return `${stamp}${message.sender}: ${message.text}`;
    })
    .join("\n");
}

function cleanReply(reply) {
  const text = String(reply ?? "")
    .replace(new RegExp(AUTO_QA_SILENT, "gi"), "")
    .replace(/^["“”'`]+|["“”'`]+$/g, "")
    .trim();

  if (!text) return "";
  if (/没有.*(相关|足够).*?(信息|记录|内容)/.test(text)) return "";
  if (/无法.*(根据|基于).*?(聊天|记录).*?(回答|判断)/.test(text)) return "";
  if (/不知道|不确定/.test(text) && /聊天记录|记录里/.test(text)) return "";

  return text;
}

export async function createAutoQaSuggestion({
  fallbackPrefix,
  messages,
  question,
  threadId,
  threadTitle,
  threadType,
}) {
  const evidence = findAutoQaEvidence({ question, messages, fallbackPrefix });
  if (!evidence) return null;
  const controller = new AbortController();
  const timeout = globalThis.setTimeout(
    () => controller.abort(),
    AUTO_QA_REQUEST_TIMEOUT_MS,
  );

  const context = [
    `当前${threadType === "group" ? "群聊" : "私聊"}：${threadTitle}`,
    "",
    "当前聊天记录：",
    formatMessagesForContext(messages),
    "",
    "前端已索引到的候选历史消息：",
    formatEvidence(evidence),
  ].join("\n");

  const prompt = [
    `用户刚刚在当前聊天窗口问：${question}`,
    "请只基于“当前聊天记录”和“候选历史消息”回答。",
    "如果候选历史消息不足以支持答案，只输出：__QQ_AGENT_SILENT__",
    "如果可以回答，输出一句自然简洁的中文回答，不要编造，不要输出标题，不要说你用了外部知识。",
  ].join("\n");

  try {
    const response = await fetch(`${API_BASE_URL}/api/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      signal: controller.signal,
      body: JSON.stringify({
        context,
        history: [],
        message: prompt,
        sessionId: `qq-agent-auto-qa-${threadId}`,
      }),
    });

    if (!response.ok) return null;

    const data = await response.json();
    const answer = cleanReply(data.reply || data.output || data.message || "");
    if (!answer) return null;
    const anchorMessageId = chooseAnswerAnchorId({
      answer,
      fallbackAnchorId: evidence.anchorMessageId,
      fallbackPrefix,
      messages,
      question,
    });

    return {
      answer,
      anchorMessageId,
      evidence,
      id: `auto-qa-${threadId}-${Date.now()}`,
    };
  } catch {
    return null;
  } finally {
    globalThis.clearTimeout(timeout);
  }
}
