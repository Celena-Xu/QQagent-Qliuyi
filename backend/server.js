import "dotenv/config";
import cors from "cors";
import express from "express";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { groupChatMeta } from "../frontend/src/data/groupChatContext.js";
import { demoSummaryBlocks } from "../frontend/src/data/summaryBlocks.js";
import { prepareSummaryBlocksForDisplay } from "../frontend/src/engine/summaryEngine.js";
import { visibleSummaryBlocks } from "../frontend/src/data/groupVisibility.js";

const app = express();
const port = Number(process.env.PORT || 8787);
const execFileAsync = promisify(execFile);
const CHAT_PROVIDER_TIMEOUT_MS = Number(process.env.CHAT_PROVIDER_TIMEOUT_MS || 18000);

app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "qq-agent-demo-backend" });
});

app.post("/api/chat", async (req, res) => {
  const {
    context = "",
    history = [],
    message,
    quickActionId = "",
    sessionId = "qq-agent-demo",
  } = req.body ?? {};

  if (!message || typeof message !== "string") {
    return res.status(400).json({ error: "message is required" });
  }

  try {
    const hermesReply = await callHermesAgent({
      message: buildAgentPrompt({ context, history, message, quickActionId }),
      sessionId,
    });
    return res.json(
      buildChatResponsePayload({ context, quickActionId, reply: hermesReply, userMessage: message }),
    );
  } catch (error) {
    console.warn(`Q Liuyi chat provider fallback: ${error.message}`);
    return res.json({
      ...buildLocalChatFallback({ context, message, quickActionId }),
      source: "local-fallback",
    });
  }
});

app.post("/api/summary-blocks", async (req, res) => {
  const { blockIds = [], groupId = "all" } = req.body ?? {};
  const sourceBlocks = selectSummaryBlocks({ blockIds, groupId });

  if (sourceBlocks.length === 0) {
    return res.json({ blocks: [], source: "empty" });
  }

  return res.json({
    blocks: prepareSummaryBlocksForDisplay(sourceBlocks),
    source: "local",
  });
});

app.listen(port, () => {
  console.log(`QQ Agent backend listening on http://localhost:${port}`);
});

async function callHermesAgent({ message, sessionId, systemPrompt }) {
  const mode = process.env.HERMES_MODE || "cli";
  const singlePromptMessage = systemPrompt
    ? `${systemPrompt}\n\n${message}`
    : message;

  if (mode === "minimax") {
    return callOpenAiCompatibleApi({
      apiKey: process.env.MINIMAX_API_KEY,
      baseUrl: process.env.MINIMAX_BASE_URL || "https://api.minimaxi.com/v1",
      model: process.env.MINIMAX_MODEL || "MiniMax-M2.7",
      message,
      providerName: "MiniMax",
      sessionId,
      systemPrompt,
      withSessionId: true,
    });
  }

  if (mode === "ark") {
    return callOpenAiCompatibleApi({
      apiKey: process.env.ARK_API_KEY,
      baseUrl:
        process.env.ARK_BASE_URL ||
        "https://ark.cn-beijing.volces.com/api/coding/v3",
      model: process.env.ARK_MODEL || "Doubao-Seed-2.0-lite",
      message,
      providerName: "Ark",
      sessionId,
      systemPrompt,
    });
  }

  if (mode === "deepseek") {
    return callOpenAiCompatibleApi({
      apiKey: process.env.DEEPSEEK_API_KEY,
      baseUrl: process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com",
      extraBody: buildDeepSeekExtraBody(),
      message,
      model: process.env.DEEPSEEK_MODEL || "deepseek-v4-flash",
      providerName: "DeepSeek",
      sessionId,
      systemPrompt,
    });
  }

  if (mode === "cli") {
    return callHermesCli({ message: singlePromptMessage, sessionId });
  }

  const endpoint = process.env.HERMES_AGENT_URL;
  const apiKey = process.env.HERMES_API_KEY;

  if (!endpoint) {
    return [
      "Hermes endpoint is not configured yet.",
      "Set HERMES_AGENT_URL and HERMES_API_KEY in backend/.env.",
      `Received message: ${singlePromptMessage}`,
      `Session: ${sessionId}`,
    ].join("\n");
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
    },
    body: JSON.stringify({
      input: singlePromptMessage,
      sessionId,
      metadata: {
        channel: "qq-agent-demo",
      },
    }),
    signal: providerTimeoutSignal(),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Hermes request failed: ${response.status} ${text}`);
  }

  const data = await response.json();

  return (
    data.reply ||
    data.output ||
    data.message ||
    data.content ||
    JSON.stringify(data, null, 2)
  );
}

async function callOpenAiCompatibleApi({
  apiKey,
  baseUrl,
  extraBody,
  message,
  model,
  providerName,
  sessionId,
  systemPrompt,
  withSessionId = false,
}) {
  if (!apiKey) {
    throw new Error(`${providerName} API key is not configured in backend/.env`);
  }

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "system",
          content:
            systemPrompt ||
            "你是 QQ Agent。请只输出适合聊天气泡展示的最终回答，不要输出思考过程。",
        },
        {
          role: "user",
          content: message,
        },
      ],
      temperature: 0.3,
      max_tokens: 800,
      ...(extraBody ?? {}),
      ...(withSessionId
        ? {
            extra_body: {
              session_id: sessionId,
            },
          }
        : {}),
    }),
    signal: providerTimeoutSignal(),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`${providerName} request failed: ${response.status} ${text}`);
  }

  const data = await response.json();
  const content =
    data?.choices?.[0]?.message?.content ||
    data?.reply ||
    data?.output ||
    data?.message ||
    "";
  const cleaned = stripThinkingContent(String(content)).trim();

  if (!cleaned) {
    throw new Error(`${providerName} API returned no content`);
  }

  return cleaned;
}

function buildDeepSeekExtraBody() {
  const thinkingMode = process.env.DEEPSEEK_THINKING || "disabled";
  if (thinkingMode === "enabled") {
    return {
      reasoning_effort: process.env.DEEPSEEK_REASONING_EFFORT || "high",
      thinking: { type: "enabled" },
    };
  }

  return {
    thinking: { type: "disabled" },
  };
}

function stripThinkingContent(content) {
  return content
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/^\s*思考[:：][\s\S]*?回答[:：]/i, "")
    .trim();
}

function providerTimeoutSignal() {
  if (typeof AbortSignal === "undefined" || typeof AbortSignal.timeout !== "function") {
    return undefined;
  }

  return AbortSignal.timeout(CHAT_PROVIDER_TIMEOUT_MS);
}

function isTodoExtractionRequest({ message, quickActionId }) {
  return quickActionId === "todo" || /待办|待处理|事项/.test(String(message ?? ""));
}

function todoWindowText(window) {
  return [window?.title, window?.summary, window?.triggers].filter(Boolean).join(" ");
}

const TODO_DIRECT_USER_PATTERN =
  /@我|@你|点名我|需要我|让我|等我|我负责|我主导|需要你|等你|你负责|你主导/;
const TODO_BROAD_NOTICE_PATTERN =
  /@所有人|@全体|所有人|全员|请大家|要求大家|提醒大家|提醒所有人|大家务必|大家需要|通知/;
const TODO_DEADLINE_PATTERN =
  /截止|倒计时|通道关闭|还有不到|距离.*还有|最后一天|最后一小时|今晚|明天|明早|周[一二三四五六日]|\d+月\d+日|\d{1,2}:\d{2}/;
const TODO_GROUP_ACTION_PATTERN =
  /提交|查看|检查|填写|转发|私发|上传|下载|接水|收拾|集合|投票|报名|确认|准备|阅读|保存|回复|分工|订房|剪短|声明/;
const TODO_HARD_ACTION_PATTERN =
  /提交|查看邮箱|转发|填写|私发|上传|下载|接水|收拾|集合|投票|分工|订房|逐项检查|务必.*阅读|仔细阅读/;
const TODO_LOW_VALUE_PATTERN =
  /技术互助|格式答疑|答疑|FAQ|规则.*确认|反复确认|是否可以|可以吗|接口|API|token|key|报错|debug|调试|重试|解决了|页数超出|硬性限制|小程序和网页版|作品形式|PPT页数|跨校组队/;
const TODO_PASSIVE_CHAT_PATTERN =
  /刷屏|静音|晚安|睡觉|假装睡觉|低优先级|尾声|水群|闲聊|跑题|吐槽|明早再看|明早再重看|自己解决/;

function isActionableTodoWindow(window) {
  const text = todoWindowText(window);
  const hasDirectUserAction = TODO_DIRECT_USER_PATTERN.test(text) && TODO_GROUP_ACTION_PATTERN.test(text);
  const hasBroadNotice = TODO_BROAD_NOTICE_PATTERN.test(text);
  const hasDeadline = TODO_DEADLINE_PATTERN.test(text);
  const hasGroupAction = TODO_GROUP_ACTION_PATTERN.test(text);
  const hasHardAction = TODO_HARD_ACTION_PATTERN.test(text);
  const isLowValue = TODO_LOW_VALUE_PATTERN.test(text);
  const isPassiveChat = TODO_PASSIVE_CHAT_PATTERN.test(text);

  if (isPassiveChat && !hasDirectUserAction && !hasHardAction) return false;
  if (isLowValue && !hasBroadNotice && !hasDirectUserAction) return false;
  if (hasDirectUserAction) return true;
  if (hasBroadNotice && (hasGroupAction || hasDeadline)) return true;
  if (hasDeadline && hasHardAction) return true;
  return false;
}

function todoCardIntro(defaultIntro, items) {
  return items.length > 0 ? defaultIntro : "这段聊天里暂时没有明确待办。";
}

function buildTodoPromptGuidance(context) {
  const windows = extractContextSummaryWindows(context);
  const actionableTitles = windows.filter(isActionableTodoWindow).map((window) => window.title);
  const excludedTitles = windows
    .filter((window) => !isActionableTodoWindow(window))
    .map((window) => window.title)
    .filter((title) => /答疑|互助|调试|规则|确认|FAQ|讨论|刷屏|尾声|静音|睡觉/.test(title))
    .slice(-8);

  return [
    actionableTitles.length > 0
      ? `12. 可作为待办来源的窗口优先限于：${actionableTitles.slice(-8).join("、")}。`
      : "12. 当前上下文没有明显待办来源，除非原文有明确动作，否则 items 输出空数组。",
    excludedTitles.length > 0
      ? `13. 这些窗口不要作为待办来源：${excludedTitles.join("、")}。`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function buildLocalChatFallback({ context, message, quickActionId }) {
  const windows = extractContextSummaryWindows(context);
  if (isTodoExtractionRequest({ message, quickActionId })) {
    return buildLocalTodoFallback(windows);
  }

  const title = extractContextTitle(context);
  const pickedWindows = windows.slice(-4);
  if (pickedWindows.length > 0) {
    return {
      reply: [
        "我先按已识别的重点窗口帮你看：",
        ...pickedWindows.map(
          (window, index) => `${index + 1}. ${window.title}：${window.summary}`,
        ),
        title ? `这些都来自「${title}」的聊天上下文。` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    };
  }

  const messages = extractContextMessages(context).slice(-5);
  if (messages.length > 0) {
    return {
      reply: [
        "我先按最后几条原文帮你看：",
        ...messages.map((item) => `- ${item.sender}：${item.text}`),
      ].join("\n"),
    };
  }

  return {
    reply: "我已经收到你的问题，但这段上下文里暂时没有足够信息可以回答。",
  };
}

function buildLocalTodoFallback(windows) {
  const items = windows
    .filter(isActionableTodoWindow)
    .slice(-5)
    .map((window) => ({
      actionLabel: "去处理",
      description: cleanGeneratedCopy(window.summary, 44),
      statusLabel: /截止|提交|DDL|今晚|明天/.test(`${window.title} ${window.summary}`)
        ? "紧急"
        : "待处理",
      title: cleanGeneratedCopy(window.title, 14),
      tone: /截止|提交|DDL|今晚|明天/.test(`${window.title} ${window.summary}`)
        ? "urgent"
        : "pending",
    }));

  const card = {
    intro: todoCardIntro("我先按群聊重点提取了这些待办：", items),
    items,
    secondaryActions: ["不够准确？", "创建日程"],
    type: "todo",
  };

  return {
    card,
    reply: card.intro,
  };
}

function extractContextTitle(context) {
  const match = String(context ?? "").match(/^当前(?:群聊|单聊)：(.+)$/m);
  return match?.[1]?.trim() ?? "";
}

function extractContextSummaryWindows(context) {
  const windows = [];
  let current = null;

  for (const line of String(context ?? "").split("\n")) {
    const titleMatch = /^- (.*?)｜(.+)$/.exec(line.trim());
    if (titleMatch) {
      current = {
        summary: "",
        timeRange: titleMatch[1].trim(),
        title: titleMatch[2].trim(),
        triggers: "",
      };
      windows.push(current);
      continue;
    }

    const summaryMatch = /^摘要[:：](.+)$/.exec(line.trim());
    if (summaryMatch && current) {
      current.summary = summaryMatch[1].trim();
    }

    const triggersMatch = /^触发[:：](.+)$/.exec(line.trim());
    if (triggersMatch && current) {
      current.triggers = triggersMatch[1].trim();
    }
  }

  return windows.filter((window) => window.title || window.summary);
}

function extractContextMessages(context) {
  return String(context ?? "")
    .split("\n")
    .map((line) => {
      const match = /^\[(.*?)\]\s*([^:：]+)[:：]\s*(.+)$/.exec(line.trim());
      if (!match) return null;
      return {
        sender: match[2].trim(),
        text: cleanGeneratedCopy(match[3].trim(), 80),
        time: match[1].trim(),
      };
    })
    .filter(Boolean);
}

function buildAgentPrompt({ context, history, message, quickActionId }) {
  const safeContext =
    typeof context === "string" && context.trim()
      ? context.trim().slice(0, 60000)
      : "暂无可用聊天记录。";
  const safeHistory = Array.isArray(history)
    ? history
        .slice(-10)
        .map((item) => {
          const role = item?.role === "user" ? "用户" : "QQ Agent";
          const text = typeof item?.text === "string" ? item.text : "";
          return `${role}: ${text}`.slice(0, 1200);
        })
        .filter(Boolean)
      .join("\n")
    : "";
  const wantsTodoCard = isTodoExtractionRequest({ message, quickActionId });
  const wantsSpecialAttention = quickActionId === "special";
  const todoPromptGuidance = wantsTodoCard ? buildTodoPromptGuidance(safeContext) : "";

  return [
    "你是 QQ Agent，运行在一个 QQ 前端 demo 里。",
    "你可以读取下方提供的最近群聊和单聊记录，并基于这些记录回答用户。",
    "要求：",
    "1. 优先使用聊天记录中的事实，不要编造不存在的聊天内容。",
    "2. 如果问题超出聊天记录范围，明确说明记录里没有相关信息。",
    "3. 回复要自然、简洁，适合显示在手机聊天气泡里。",
    "4. 可以主动帮用户总结待办、人物、时间、群聊重点。",
    "5. 需要分点时可以使用简短 Markdown：加粗重点、无序列表、编号列表、行内代码；不要堆很长标题。",
    wantsSpecialAttention
      ? "6. 本轮是 Q留意的「特别留意」设置请求。请先自然确认你会特别留意用户提到的主题，再结合聊天记录说明你会重点关注哪些相关信号。不要只复读固定模板，也不要编造聊天记录外的事实。"
      : "",
    wantsTodoCard
      ? [
          "6. 本轮是 Q留意的「待办提取」功能页。你必须自主从聊天记录里动态提取待办，并严格输出 JSON，不要输出 Markdown、代码围栏、解释或多余文本。",
          "7. JSON 格式必须是：{\"reply\":\"一句自然总结\",\"card\":{\"type\":\"todo\",\"intro\":\"卡片开头文案\",\"items\":[{\"statusLabel\":\"紧急|待处理|已安排|提醒\",\"tone\":\"urgent|pending|normal\",\"title\":\"待办标题\",\"description\":\"基于聊天记录的一句话说明\",\"actionLabel\":\"按钮文案\"}],\"secondaryActions\":[\"不够准确？\",\"创建日程\"]}}",
          "8. items 必须完全来自聊天记录，数量 0 到 5 条；只提取有明确执行动作的事项，例如提交/查看/检查/填写/转发/私发/接水/集合/回复，并且最好有截止、全员通知、负责人或时间约束。",
          "9. 不要把普通 FAQ、格式答疑、技术互助、接口报错调试、规则确认、刷屏静音、晚安睡觉、低优先级尾声、单纯“可以吗/是否可以”的问答当成待办；除非同一窗口明确要求大家执行某个动作。",
          "10. 若聊天记录里没有明确待办，输出 items: []，intro 写清楚未发现明确待办，reply 也保持自然简短。",
          "11. title 不超过 12 个中文字符，description 不超过 34 个中文字符，actionLabel 不超过 8 个中文字符。",
          todoPromptGuidance,
        ].join("\n")
      : "",
    "",
    "最近聊天记录：",
    safeContext,
    "",
    "当前 QQ Agent 会话历史：",
    safeHistory || "暂无。",
    "",
    `用户最新消息：${message}`,
  ].join("\n");
}

function normalizedTodoText(value) {
  return String(value ?? "").replace(/\s+/g, "");
}

function isLikelySameTodoWindow(itemText, window) {
  const normalizedItem = normalizedTodoText(itemText);
  const normalizedTitle = normalizedTodoText(window.title);
  if (normalizedTitle && normalizedItem.includes(normalizedTitle)) return true;
  if (normalizedTitle && normalizedTitle.includes(normalizedItem) && normalizedItem.length >= 6) return true;

  const titleTerms = normalizedTitle.match(/[\u4e00-\u9fa5A-Za-z0-9]{2,}/g) ?? [];
  return titleTerms.filter((term) => normalizedItem.includes(term)).length >= 2;
}

function isActionableTodoItem(item, contextWindows = []) {
  const itemText = [
    item.title,
    item.description,
    item.actionLabel,
    item.statusLabel,
  ]
    .filter(Boolean)
    .join(" ");
  const relatedWindows = contextWindows.filter((window) => isLikelySameTodoWindow(itemText, window));

  if (relatedWindows.some((window) => !isActionableTodoWindow(window))) return false;
  if (TODO_LOW_VALUE_PATTERN.test(itemText) && relatedWindows.length === 0) return false;
  if (relatedWindows.some(isActionableTodoWindow)) return true;

  const hasDirectUserAction =
    TODO_DIRECT_USER_PATTERN.test(itemText) && TODO_GROUP_ACTION_PATTERN.test(itemText);
  const hasBroadNotice = TODO_BROAD_NOTICE_PATTERN.test(itemText);
  const hasDeadline = TODO_DEADLINE_PATTERN.test(itemText);
  const hasHardAction = TODO_HARD_ACTION_PATTERN.test(itemText);
  const isPassiveChat = TODO_PASSIVE_CHAT_PATTERN.test(itemText);
  if (isPassiveChat && !hasDirectUserAction && !hasHardAction) return false;
  return hasDirectUserAction || (hasBroadNotice && hasHardAction) || (hasDeadline && hasHardAction);
}

function buildChatResponsePayload({ context = "", quickActionId, reply, userMessage }) {
  const cleanedReply = stripThinkingContent(String(reply ?? "")).trim();
  if (!isTodoExtractionRequest({ message: userMessage, quickActionId })) {
    return { reply: cleanedReply };
  }

  try {
    const parsed = parseQliuyiTodoPayload(cleanedReply, { context });
    return {
      card: parsed.card,
      reply: parsed.reply,
    };
  } catch {
    return { reply: cleanedReply };
  }
}

function parseQliuyiTodoPayload(reply, { context = "" } = {}) {
  const cleaned = stripThinkingContent(String(reply))
    .replace(/```(?:json)?/gi, "")
    .replace(/```/g, "")
    .trim();
  const parsed = JSON.parse(extractJsonCandidate(cleaned));
  const cardSource = parsed?.card ?? parsed;
  const contextWindows = extractContextSummaryWindows(context);
  const items = Array.isArray(cardSource?.items)
    ? cardSource.items
    : Array.isArray(cardSource?.todos)
      ? cardSource.todos
      : [];

  const card = {
    intro: "",
    items: items
      .map((item) => {
        const title = cleanGeneratedCopy(item?.title ?? item?.name, 14);
        const description = cleanGeneratedCopy(
          item?.description ?? item?.detail ?? item?.summary,
          44,
        );
        if (!title && !description) return null;

        return {
          actionLabel: cleanGeneratedCopy(
            item?.actionLabel ?? item?.action ?? item?.buttonText ?? "去处理",
            8,
          ),
          description,
          statusLabel: cleanGeneratedCopy(
            item?.statusLabel ?? item?.status ?? item?.priority ?? "待处理",
            6,
          ),
          title: title || "待办事项",
          tone: normalizeTodoTone(item?.tone ?? item?.priority ?? item?.status),
        };
      })
      .filter(Boolean)
      .filter((item) => isActionableTodoItem(item, contextWindows))
      .slice(0, 5),
    secondaryActions: Array.isArray(cardSource?.secondaryActions)
      ? cardSource.secondaryActions.map((action) => cleanGeneratedCopy(action, 8)).filter(Boolean).slice(0, 2)
      : ["不够准确？", "创建日程"],
    type: "todo",
  };
  card.intro = todoCardIntro(
    cleanGeneratedCopy(cardSource?.intro ?? parsed?.reply ?? "我为你提取了下面这些待办：", 60),
    card.items,
  );

  return {
    card,
    reply: cleanGeneratedCopy(parsed?.reply ?? card.intro, 80),
  };
}

function normalizeTodoTone(value) {
  const text = String(value ?? "").toLowerCase();
  if (/urgent|high|紧急|重要|截止|今晚|马上|尽快/.test(text)) return "urgent";
  if (/normal|一般|提醒|已安排/.test(text)) return "normal";
  return "pending";
}

function selectSummaryBlocks({ blockIds, groupId }) {
  const idSet =
    Array.isArray(blockIds) && blockIds.length > 0
      ? new Set(blockIds.map(String))
      : null;
  const selectedGroupId = typeof groupId === "string" ? groupId : "all";

  const selectedBlocks = demoSummaryBlocks.filter((block) => {
    if (idSet && !idSet.has(block.id)) return false;
    if (selectedGroupId !== "all" && block.groupId !== selectedGroupId) return false;
    return true;
  });
  const messagesByGroup = Object.fromEntries(
    Object.entries(groupChatMeta).map(([id, meta]) => [id, meta.messages]),
  );

  return visibleSummaryBlocks(selectedBlocks, messagesByGroup);
}

function extractJsonCandidate(text) {
  if (text.startsWith("{") || text.startsWith("[")) return text;

  const objectStart = text.indexOf("{");
  const objectEnd = text.lastIndexOf("}");
  const arrayStart = text.indexOf("[");
  const arrayEnd = text.lastIndexOf("]");

  if (
    objectStart !== -1 &&
    objectEnd > objectStart &&
    (arrayStart === -1 || objectStart < arrayStart)
  ) {
    return text.slice(objectStart, objectEnd + 1);
  }

  if (arrayStart !== -1 && arrayEnd > arrayStart) {
    return text.slice(arrayStart, arrayEnd + 1);
  }

  throw new Error("Hermes summary response was not JSON");
}

function cleanGeneratedCopy(value, maxChars) {
  const text = String(value ?? "")
    .replace(/\s+/g, " ")
    .replace(/[“”"]/g, "")
    .trim();

  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars - 1)}…`;
}

async function callHermesCli({ message, sessionId }) {
  const hermesBin = process.env.HERMES_CLI_PATH || "hermes";

  const { stdout, stderr } = await execFileAsync(
    hermesBin,
    [
      "chat",
      "-q",
      message,
      "-Q",
      "--source",
      "tool",
      "--ignore-rules",
      "--pass-session-id",
    ],
    {
      env: {
        ...process.env,
        HERMES_SESSION_ID: sessionId,
      },
      maxBuffer: 1024 * 1024,
    },
  );

  const output = `${stdout}\n${stderr}`.trim();
  const cleaned = output
    .split("\n")
    .filter((line) => !line.startsWith("session_id:"))
    .join("\n")
    .trim();

  if (!cleaned) {
    throw new Error("Hermes CLI returned no content");
  }

  return cleaned;
}
