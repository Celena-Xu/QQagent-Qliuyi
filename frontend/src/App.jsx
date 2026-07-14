import { useState } from "react";
import ExportedQQFrame from "./components/ExportedQQFrame";
import {
  buildPrivateChatContext,
  buildRecentChatContext,
  getRecentChatThreadTitle,
} from "./data/chatRecords";
import { buildGroupChatContext, getGroupChatTitle } from "./data/groupChatContext";
import {
  createSpecialAttentionRule,
  normalizeSpecialAttentionRules,
} from "./engine/specialAttentionEngine";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8787";
const STREAM_CHAR_DELAY_MS = 14;
const STREAM_PUNCTUATION_DELAY_MS = 70;
const SPECIAL_ATTENTION_STORAGE_KEY = "qq-agent-special-attention-v1";
const DEMO_STORAGE_KEY_PREFIX = "qq-agent-";
const GROUP_SPECIAL_ATTENTION_GUIDE_TEXT =
  "你可以告诉我感兴趣的话题，让我为你特别留意。\n\n试试这样说：";
const GROUP_AGENT_ASK_GUIDE_TEXT =
  "你可以问我关于这个群聊或是某个群成员的任何问题，凭印象问也没关系，我都可以为你找到答案～";
const GROUP_SPECIAL_ATTENTION_SUGGESTIONS = {
  "group-close": [
    "帮我关注查寝和停水提醒",
    "帮我留意寝室聚餐时间和集合地点",
    "以后有关宿管通知的消息都特别留意",
  ],
  "group-contest": [
    "帮我关注作品提交格式和截止时间",
    "帮我特别留意和 Demo 调试有关的消息",
    "以后有关提交指南和退回原因的消息都提醒我",
  ],
  "group-game": [
    "帮我关注五排组队和明晚安排",
    "以后有人说缺人开黑就特别留意",
    "帮我留意 F.I.L.O 什么时候上线",
  ],
  "group-hobby": [
    "帮我关注黄山集合时间和装备提醒",
    "以后有关雨衣、路线文件和住宿的消息都特别留意",
    "帮我留意黄山行程最后确认的信息",
  ],
  "group-intern": [
    "帮我关注有关游戏策划的岗位JD",
    "以后有策划面试准备和作品集建议都提醒我",
    "帮我特别留意米哈游、鹰角和莉莉丝的实习信息",
  ],
};
const PRIVATE_AGENT_HISTORY_GUIDE_TEXT =
  "只要是有关你们对话的内容，就算记不清楚，也可以向我提问哦！\n\n你可以这样问我：";
const PRIVATE_SPECIAL_ATTENTION_GUIDE_TEXT =
  "告诉我你想留意关于TA的哪些事。以后聊天里再提到相关内容，我都会帮你记下来，也可以在简报中提醒你。\n试试这样说：";
const PRIVATE_AGENT_HISTORY_GUIDE_SUGGESTIONS = {
  "private-pinned": [
    "我们之前是不是说过春天要去吃什么新开的店？",
    "他有哪几次在我很忙或没吃饭的时候照顾我？",
    "我们从寒假到开学有哪些后来又接上的小约定？",
  ],
  "private-friend": [
    "她之前是不是记得我喜欢某种口味？都体现在哪些聊天里？",
    "面包猫有哪些投喂是从寒假约定延续到开学后的？",
    "我们好像约过五一去一个甜品相关的活动，具体是什么？",
  ],
};

function resetDemoMemoryOnRefresh() {
  if (typeof window === "undefined") return;

  try {
    for (let index = window.localStorage.length - 1; index >= 0; index -= 1) {
      const key = window.localStorage.key(index);
      if (key?.startsWith(DEMO_STORAGE_KEY_PREFIX)) {
        window.localStorage.removeItem(key);
      }
    }
  } catch {
    // Demo-only reset: ignore storage failures.
  }
}

resetDemoMemoryOnRefresh();

function getPrivateHistoryGuideSuggestions(threadId) {
  return (
    PRIVATE_AGENT_HISTORY_GUIDE_SUGGESTIONS[threadId] ?? [
      "我们之前是不是约过一件我后来差点忘了的事？",
      "对方有哪些反复出现、但我只记得大概的偏好或习惯？",
      "这段关系里有哪些从很早以前延续到最近的小约定？",
    ]
  );
}

function getPrivateSpecialAttentionSuggestions(threadId) {
  const username = getRecentChatThreadTitle(threadId);
  if (threadId === "private-pinned") {
    return [
      "Snapper提到想去吃的餐厅就帮我记下来",
      "帮我留意Snapper想去的毕业旅行目的地",
      "帮我留意Snapper的课程表变动情况",
    ];
  }

  return [
    `${username}约我出去玩时提醒我`,
    `帮我留意${username}的考试安排`,
    `帮我留意${username}的课程表变动`,
  ];
}

function getGroupSpecialAttentionSuggestions(groupId) {
  return (
    GROUP_SPECIAL_ATTENTION_SUGGESTIONS[groupId] ?? [
      "帮我关注和我最近目标有关的话题",
      "以后这类消息出现时都特别留意",
      "帮我留意重要文件、截止时间和后续安排",
    ]
  );
}

function loadStoredSpecialAttentionRules() {
  if (typeof window === "undefined") return [];

  try {
    return normalizeSpecialAttentionRules(
      JSON.parse(window.localStorage.getItem(SPECIAL_ATTENTION_STORAGE_KEY) ?? "[]"),
    );
  } catch {
    return [];
  }
}

function storeSpecialAttentionRules(rules) {
  if (typeof window === "undefined") return;

  try {
    const normalized = normalizeSpecialAttentionRules(rules);
    if (normalized.length === 0) {
      window.localStorage.removeItem(SPECIAL_ATTENTION_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(SPECIAL_ATTENTION_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Keep the in-memory demo state even if localStorage is unavailable.
  }
}

function sleep(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function revealAssistantText(text, onUpdate) {
  const content = String(text ?? "").trim();
  if (!content) {
    onUpdate("");
    return;
  }

  let visibleText = "";
  for (const char of content) {
    visibleText += char;
    onUpdate(visibleText);
    await sleep(/[。！？!?；;\n]/.test(char) ? STREAM_PUNCTUATION_DELAY_MS : STREAM_CHAR_DELAY_MS);
  }
}

function updateMessageText(messages, messageId, text, extra = {}) {
  return messages.map((message) =>
    message.id === messageId ? { ...message, text, ...extra } : message,
  );
}

async function readBackendError(response) {
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    const payload = await response.json().catch(() => ({}));
    return payload.error || payload.message || "后端暂时没有返回可用结果";
  }

  const text = await response.text().catch(() => "");
  return text.trim() || "后端暂时没有返回可用结果";
}

function friendlyBackendError(error) {
  const message = String(error?.message ?? "").trim();
  if (/Failed to fetch|NetworkError|Load failed|Request failed/i.test(message)) {
    return "Q留意刚才没有连上后端，可以再问一次。";
  }

  return `Q留意刚才读取上下文失败了：${message || "后端暂时不可用"}`;
}

const SHOW_Q_LIUYI_INTRO = true;

export default function App() {
  const [introVisible, setIntroVisible] = useState(SHOW_Q_LIUYI_INTRO);
  const [introLeaving, setIntroLeaving] = useState(false);
  const [agentDraft, setAgentDraft] = useState(
    "帮我总结这6小时未读里我需要注意的事情。",
  );
  const [agentMessages, setAgentMessages] = useState([
    {
      id: "agent-welcome",
      role: "assistant",
      text: "你好，我是 QQ Agent。你可以问我这6小时未读里发生了什么，我会基于当前 demo 里的聊天记录回答。",
    },
  ]);
  const [agentLoading, setAgentLoading] = useState(false);
  const [groupAgentSessions, setGroupAgentSessions] = useState({});
  const [groupSpecialAttentionSessions, setGroupSpecialAttentionSessions] = useState({});
  const [privateAgentSessions, setPrivateAgentSessions] = useState({});
  const [privateSpecialAttentionSessions, setPrivateSpecialAttentionSessions] = useState({});
  const [specialAttentionRules, setSpecialAttentionRules] = useState(loadStoredSpecialAttentionRules);

  function createGroupAgentSession(groupId) {
    return {
      draft: "",
      loading: false,
      messages: [
        {
          id: `group-agent-welcome-${groupId}`,
          role: "assistant",
          text: "大家聊过的都可以问我哦，不知道大家聊了什么也可以问我",
        },
      ],
      title: `小企鹅QQAgent · ${getGroupChatTitle(groupId)}`,
    };
  }

  function createGroupSpecialAttentionSession(groupId) {
    return {
      draft: "",
      loading: false,
      messages: [
        {
          id: `group-special-attention-guide-${groupId}`,
          role: "assistant",
          suggestions: getGroupSpecialAttentionSuggestions(groupId),
          text: GROUP_SPECIAL_ATTENTION_GUIDE_TEXT,
        },
      ],
      title: "特别留意",
    };
  }

  function createPrivateAgentSession(threadId) {
    return {
      draft: "",
      loading: false,
      messages: [
        {
          id: `private-agent-welcome-${threadId}`,
          role: "assistant",
          text: "这段单聊都可以问我。我可以帮你总结话题、提炼待办提醒，也可以回答聊天里的具体问题。",
        },
      ],
      title: `Q留意 · ${getRecentChatThreadTitle(threadId)}`,
    };
  }

  function createPrivateSpecialAttentionSession(threadId) {
    return {
      draft: "",
      loading: false,
      messages: [
        {
          id: `private-special-attention-guide-${threadId}`,
          role: "assistant",
          suggestions: getPrivateSpecialAttentionSuggestions(threadId),
          text: PRIVATE_SPECIAL_ATTENTION_GUIDE_TEXT,
        },
      ],
      title: "特别留意",
    };
  }

  function updateGroupAgentSession(groupId, updater) {
    setGroupAgentSessions((current) => {
      const previous = current[groupId] ?? createGroupAgentSession(groupId);
      return {
        ...current,
        [groupId]: updater(previous),
      };
    });
  }

  function updateGroupSpecialAttentionSession(groupId, updater) {
    setGroupSpecialAttentionSessions((current) => {
      const previous = current[groupId] ?? createGroupSpecialAttentionSession(groupId);
      return {
        ...current,
        [groupId]: updater(previous),
      };
    });
  }

  function updatePrivateAgentSession(threadId, updater) {
    setPrivateAgentSessions((current) => {
      const previous = current[threadId] ?? createPrivateAgentSession(threadId);
      return {
        ...current,
        [threadId]: updater(previous),
      };
    });
  }

  function updatePrivateSpecialAttentionSession(threadId, updater) {
    setPrivateSpecialAttentionSessions((current) => {
      const previous = current[threadId] ?? createPrivateSpecialAttentionSession(threadId);
      return {
        ...current,
        [threadId]: updater(previous),
      };
    });
  }

  async function handleAgentSend(message) {
    if (!message.trim() || agentLoading) return;

    const now = Date.now();
    const userMessage = {
      id: `user-${now}`,
      role: "user",
      text: message,
    };
    const assistantMessageId = `agent-${now}`;
    const assistantMessage = {
      id: assistantMessageId,
      role: "assistant",
      streaming: true,
      text: "",
    };
    const nextHistory = [...agentMessages, userMessage];

    setAgentDraft("");
    setAgentMessages([...nextHistory, assistantMessage]);
    setAgentLoading(true);

    try {
      const res = await fetch(`${API_BASE_URL}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          context: buildRecentChatContext(),
          history: nextHistory,
          message,
          sessionId: "qq-agent-demo-agent",
        }),
      });

      if (!res.ok) {
        throw new Error(await readBackendError(res));
      }

      const data = await res.json();
      const reply = data.reply || JSON.stringify(data, null, 2);
      await revealAssistantText(reply, (visibleText) => {
        setAgentMessages((currentMessages) =>
          updateMessageText(currentMessages, assistantMessageId, visibleText),
        );
      });
      setAgentMessages((currentMessages) =>
        updateMessageText(currentMessages, assistantMessageId, reply, { streaming: false }),
      );
    } catch (error) {
      setAgentMessages((currentMessages) =>
        updateMessageText(currentMessages, assistantMessageId, friendlyBackendError(error), {
          streaming: false,
        }),
      );
    } finally {
      setAgentLoading(false);
    }
  }

  function handleGroupAgentDraftChange(groupId, draft) {
    updateGroupAgentSession(groupId, (session) => ({ ...session, draft }));
  }

  function handleGroupSpecialAttentionDraftChange(groupId, draft) {
    updateGroupSpecialAttentionSession(groupId, (session) => ({ ...session, draft }));
  }

  function handlePrivateAgentDraftChange(threadId, draft) {
    updatePrivateAgentSession(threadId, (session) => ({ ...session, draft }));
  }

  function handlePrivateSpecialAttentionDraftChange(threadId, draft) {
    updatePrivateSpecialAttentionSession(threadId, (session) => ({ ...session, draft }));
  }

  function handlePrivateAgentGuide(threadId) {
    const now = Date.now();
    updatePrivateAgentSession(threadId, (session) => ({
      ...session,
      draft: "",
      messages: [
        ...session.messages.filter(
          (message) => !String(message.id).includes("private-agent-welcome"),
        ),
        {
          id: `private-agent-history-guide-${threadId}-${now}`,
          role: "assistant",
          suggestions: getPrivateHistoryGuideSuggestions(threadId),
          text: PRIVATE_AGENT_HISTORY_GUIDE_TEXT,
        },
      ],
    }));
  }

  function handlePrivateSpecialAttentionGuide(threadId) {
    const now = Date.now();
    updatePrivateSpecialAttentionSession(threadId, (session) => ({
      ...session,
      draft: "",
      messages: [
        ...session.messages.filter(
          (message) =>
            !String(message.id).includes("private-special-attention-guide"),
        ),
        {
          id: `private-special-attention-guide-${threadId}-${now}`,
          role: "assistant",
          suggestions: getPrivateSpecialAttentionSuggestions(threadId),
          text: PRIVATE_SPECIAL_ATTENTION_GUIDE_TEXT,
        },
      ],
    }));
  }

  function handleGroupAgentAskGuide(groupId) {
    const now = Date.now();
    updateGroupAgentSession(groupId, (session) => ({
      ...session,
      draft: "",
      messages: [
        ...session.messages.filter(
          (message) => !String(message.id).includes("group-agent-welcome"),
        ),
        {
          id: `group-agent-ask-guide-${groupId}-${now}`,
          role: "assistant",
          text: GROUP_AGENT_ASK_GUIDE_TEXT,
        },
      ],
    }));
  }

  function handleGroupSpecialAttentionGuide(groupId) {
    const now = Date.now();
    updateGroupSpecialAttentionSession(groupId, (session) => ({
      ...session,
      draft: "",
      messages: [
        ...session.messages.filter(
          (message) =>
            !String(message.id).includes("group-special-attention-guide"),
        ),
        {
          id: `group-special-attention-guide-${groupId}-${now}`,
          role: "assistant",
          suggestions: getGroupSpecialAttentionSuggestions(groupId),
          text: GROUP_SPECIAL_ATTENTION_GUIDE_TEXT,
        },
      ],
    }));
  }

  function rememberSpecialAttentionRule(groupId, message) {
    const rule = createSpecialAttentionRule(groupId, message);
    setSpecialAttentionRules((currentRules) => {
      const nextRules = [
        ...currentRules.filter(
          (currentRule) =>
            currentRule.groupId !== rule.groupId || currentRule.label !== rule.label,
        ),
        rule,
      ].slice(-12);
      storeSpecialAttentionRules(nextRules);
      return nextRules;
    });
    return rule;
  }

  function clearSpecialAttentionRules() {
    setSpecialAttentionRules([]);
    storeSpecialAttentionRules([]);
  }

  async function handleGroupAgentSend(groupId, message, options = {}) {
    const useSpecialAttentionSession = options.quickActionId === "special";
    const sessions = useSpecialAttentionSession
      ? groupSpecialAttentionSessions
      : groupAgentSessions;
    const createSession = useSpecialAttentionSession
      ? createGroupSpecialAttentionSession
      : createGroupAgentSession;
    const updateSession = useSpecialAttentionSession
      ? updateGroupSpecialAttentionSession
      : updateGroupAgentSession;
    const messagePrefix = useSpecialAttentionSession
      ? "group-special-attention"
      : "group-agent";
    const session = sessions[groupId] ?? createSession(groupId);
    if (!message.trim() || session.loading) return;

    const now = Date.now();
    const userMessage = {
      id: `${messagePrefix}-user-${groupId}-${now}`,
      role: "user",
      text: message,
    };
    const assistantMessageId = `${messagePrefix}-${groupId}-${now}`;
    const assistantMessage = {
      id: assistantMessageId,
      role: "assistant",
      streaming: true,
      text: "",
    };
    const nextHistory = [...session.messages, userMessage];

    updateSession(groupId, (current) => ({
      ...current,
      draft: "",
      messages: [...nextHistory, assistantMessage],
      loading: true,
    }));

    if (options.quickActionId === "special") {
      rememberSpecialAttentionRule(groupId, message);
    }

    try {
      const res = await fetch(`${API_BASE_URL}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          context: buildGroupChatContext(groupId),
          history: nextHistory,
          message,
          quickActionId: options.quickActionId,
          sessionId: `qq-agent-demo-${groupId}-agent`,
        }),
      });

      if (!res.ok) {
        throw new Error(await readBackendError(res));
      }

      const data = await res.json();
      const reply = data.reply || JSON.stringify(data, null, 2);
      if (data.card) {
        updateSession(groupId, (current) => ({
          ...current,
          messages: updateMessageText(current.messages, assistantMessageId, reply, {
            card: data.card,
            streaming: false,
          }),
        }));
        return;
      }

      await revealAssistantText(reply, (visibleText) => {
        updateSession(groupId, (current) => ({
          ...current,
          messages: updateMessageText(current.messages, assistantMessageId, visibleText),
        }));
      });
      updateSession(groupId, (current) => ({
        ...current,
        messages: updateMessageText(current.messages, assistantMessageId, reply, {
          streaming: false,
        }),
      }));
    } catch (error) {
      updateSession(groupId, (current) => ({
        ...current,
        messages: updateMessageText(
          current.messages,
          assistantMessageId,
          friendlyBackendError(error),
          { streaming: false },
        ),
      }));
    } finally {
      updateSession(groupId, (current) => ({
        ...current,
        loading: false,
      }));
    }
  }

  async function handlePrivateAgentSend(threadId, message, options = {}) {
    const useSpecialAttentionSession = options.quickActionId === "special";
    const sessions = useSpecialAttentionSession
      ? privateSpecialAttentionSessions
      : privateAgentSessions;
    const createSession = useSpecialAttentionSession
      ? createPrivateSpecialAttentionSession
      : createPrivateAgentSession;
    const updateSession = useSpecialAttentionSession
      ? updatePrivateSpecialAttentionSession
      : updatePrivateAgentSession;
    const messagePrefix = useSpecialAttentionSession
      ? "private-special-attention"
      : "private-agent";
    const session = sessions[threadId] ?? createSession(threadId);
    if (!message.trim() || session.loading) return;

    const now = Date.now();
    const userMessage = {
      id: `${messagePrefix}-user-${threadId}-${now}`,
      role: "user",
      text: message,
    };
    const assistantMessageId = `${messagePrefix}-${threadId}-${now}`;
    const assistantMessage = {
      id: assistantMessageId,
      role: "assistant",
      streaming: true,
      text: "",
    };
    const nextHistory = [...session.messages, userMessage];

    updateSession(threadId, (current) => ({
      ...current,
      draft: "",
      messages: [...nextHistory, assistantMessage],
      loading: true,
    }));

    try {
      const res = await fetch(`${API_BASE_URL}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          context: buildPrivateChatContext(threadId),
          history: nextHistory,
          message,
          quickActionId: options.quickActionId,
          sessionId: `qq-agent-demo-${threadId}-private-agent`,
        }),
      });

      if (!res.ok) {
        throw new Error(await readBackendError(res));
      }

      const data = await res.json();
      const reply = data.reply || JSON.stringify(data, null, 2);
      if (data.card) {
        updateSession(threadId, (current) => ({
          ...current,
          messages: updateMessageText(current.messages, assistantMessageId, reply, {
            card: data.card,
            streaming: false,
          }),
        }));
        return;
      }

      await revealAssistantText(reply, (visibleText) => {
        updateSession(threadId, (current) => ({
          ...current,
          messages: updateMessageText(current.messages, assistantMessageId, visibleText),
        }));
      });
      updateSession(threadId, (current) => ({
        ...current,
        messages: updateMessageText(current.messages, assistantMessageId, reply, {
          streaming: false,
        }),
      }));
    } catch (error) {
      updateSession(threadId, (current) => ({
        ...current,
        messages: updateMessageText(
          current.messages,
          assistantMessageId,
          friendlyBackendError(error),
          { streaming: false },
        ),
      }));
    } finally {
      updateSession(threadId, (current) => ({
        ...current,
        loading: false,
      }));
    }
  }

  function startExperience() {
    if (introLeaving) return;
    setIntroLeaving(true);
    window.setTimeout(() => {
      setIntroVisible(false);
    }, 760);
  }

  return (
    <>
      <ExportedQQFrame
        agentDraft={agentDraft}
        agentLoading={agentLoading}
        agentMessages={agentMessages}
        groupAgentSessions={groupAgentSessions}
        groupSpecialAttentionSessions={groupSpecialAttentionSessions}
        homeFeatureIntroReady={!introVisible}
        specialAttentionRules={specialAttentionRules}
        privateAgentSessions={privateAgentSessions}
        privateSpecialAttentionSessions={privateSpecialAttentionSessions}
        onAgentDraftChange={setAgentDraft}
        onAgentSend={handleAgentSend}
        onGroupAgentDraftChange={handleGroupAgentDraftChange}
        onGroupSpecialAttentionDraftChange={handleGroupSpecialAttentionDraftChange}
        onGroupAgentAskGuide={handleGroupAgentAskGuide}
        onGroupSpecialAttentionGuide={handleGroupSpecialAttentionGuide}
        onGroupAgentSend={handleGroupAgentSend}
        onClearSpecialAttentionRules={clearSpecialAttentionRules}
        onPrivateAgentDraftChange={handlePrivateAgentDraftChange}
        onPrivateSpecialAttentionDraftChange={handlePrivateSpecialAttentionDraftChange}
        onPrivateAgentGuide={handlePrivateAgentGuide}
        onPrivateSpecialAttentionGuide={handlePrivateSpecialAttentionGuide}
        onPrivateAgentSend={handlePrivateAgentSend}
      />
      {SHOW_Q_LIUYI_INTRO && introVisible && (
        <div className={`q-liuyi-intro ${introLeaving ? "is-leaving" : ""}`}>
          <button
            aria-label="开始"
            className="q-liuyi-intro-start"
            onClick={startExperience}
            type="button"
          />
        </div>
      )}
    </>
  );
}
