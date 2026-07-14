import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import AutoQaPopover from "./AutoQaPopover";
import { getChatBubbleStyle } from "./chatBubbleLayout";
import {
  createAutoQaFallbackSuggestion,
  createAutoQaSuggestion,
  findAutoQaEvidence,
  hasAutoQaQuestionKeyword,
} from "../engine/autoQaAgent";

const imgIcon = "/figma-assets/d296ddd7e6160728acff22de99964b74dba3398b.svg";
const imgIcon1 = "/figma-assets/08176d9c78484e293b37d4a77b0d0fdf88521590.svg";
const imgKeyboardEmoji = "/figma-assets/keyboard-emoji.svg";
const imgKeyboardMic = "/figma-assets/keyboard-mic.svg";
const imgVector = "/figma-assets/a5168de4cc21ec87656c7912e85739496fb72fde.svg";
const imgVector1 = "/figma-assets/15d66913f8ecc32786153e0b091d699ce9a89b27.svg";
const imgVector2 = "/figma-assets/0e60a5a5471af10e7e409fb9d0e956a439ddafd6.svg";
const imgVector3 = "/figma-assets/8f7d640ee1a3d2ceddaee306885ad7b80f41aedf.svg";
const imgVector4 = "/figma-assets/0ef32d2c9b711db50f761d8af3f6e8d33271553f.svg";
const imgVector5 = "/figma-assets/db2df04461542d3040b728c2b2a50bfb3cf3e341.svg";
const imgVector6 = "/figma-assets/948c928291f1f344b5f817650012304c82ce1594.svg";
const imgVector7 = "/figma-assets/774e12d677021192d5be1874909679d73ffd3491.svg";
const imgVector8 = "/figma-assets/8a93fc8ed7e2d901e85eaa5489a6b5686e2f4b66.svg";
const imgVector9 = "/figma-assets/65b679cfcc62c3f9ea7a414231471bc6eb8da086.svg";
const imgVector10 = "/figma-assets/59073a9d0c8a58cc7c8a2b4821390f4f24ce5d43.svg";
const imgVector11 = "/figma-assets/f6fb85318e3d6b9f2df3bfb6b9ce2b049d316346.svg";
const imgVector12 = "/figma-assets/000225884cab72a9dbdb30907ac72cefcc5f63e4.svg";
const imgVector13 = "/figma-assets/f5b8765299d3120eaa2edbea7739b5c08de336d4.svg";
const imgVector14 = "/figma-assets/ffbeaa9e20bea4a331ffde43ba1377b61574ee9e.svg";
const imgQLiuyiSpark = "/figma-assets/q-liuyi/spark.svg";
const imgQLiuyiTodo = "/figma-assets/q-liuyi/actions/todo.svg";
const imgQLiuyiAsk = "/figma-assets/q-liuyi/actions/ask.svg";
const imgQLiuyiTopic = "/figma-assets/q-liuyi/actions/topic.svg";

const PINYIN_KEY_ROWS = [
  ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"],
  ["a", "s", "d", "f", "g", "h", "j", "k", "l"],
  ["z", "x", "c", "v", "b", "n", "m"],
];

const PINYIN_CANDIDATES = {
  hao: ["好", "号", "耗"],
  haode: ["好的", "好嘞"],
  kan: ["看", "砍"],
  kankan: ["看看", "看一看"],
  keyi: ["可以", "可"],
  le: ["了", "乐"],
  ma: ["吗", "嘛", "马"],
  ni: ["你", "呢", "尼"],
  shoudao: ["收到", "收到了"],
  wo: ["我", "喔", "握"],
  wokankan: ["我看看", "我看下"],
  yao: ["要", "邀", "咬"],
  you: ["有", "又", "由"],
  zai: ["在", "再", "载"],
  zhidao: ["知道", "知道了"],
};

const QUICK_CHINESE_SUGGESTIONS = ["收到", "我看看", "好的"];
const PRIVATE_AGENT_ACTIONS = [
  {
    id: "ask",
    icon: imgQLiuyiAsk,
    label: "聊天提问",
    prompt: null,
  },
  {
    id: "topics",
    icon: imgQLiuyiTopic,
    label: "话题总结",
    prompt: "帮我梳理最近这段时间我们都聊了什么？",
  },
  {
    id: "todo",
    icon: imgQLiuyiTodo,
    label: "待办提取",
    prompt: "帮我提炼这段单聊里需要我注意或处理的代办提醒",
  },
  {
    id: "special",
    iconType: "heart",
    label: "特别留意",
    prompt: null,
  },
];

function PrivateChatRadarIcon() {
  return (
    <svg
      aria-hidden="true"
      className="chat-q-liuyi-radar-icon"
      fill="none"
      viewBox="0 0 43.2 43.2"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="chat-q-liuyi-radar-blue-gradient" x1="8" x2="35.2" y1="7.4" y2="35.8">
          <stop stopColor="#0a84ff" />
          <stop offset="1" stopColor="#5ac8fa" />
        </linearGradient>
      </defs>
      <circle
        className="chat-q-liuyi-radar-ring chat-q-liuyi-radar-ring-inner"
        cx="21.6"
        cy="21.6"
        r="11.1"
        stroke="#fff"
        strokeDasharray="3.4 3.4"
        strokeLinecap="round"
        strokeWidth="2"
      />
      <circle
        className="chat-q-liuyi-radar-ring chat-q-liuyi-radar-ring-outer"
        cx="21.6"
        cy="21.6"
        r="16.6"
        stroke="#fff"
        strokeDasharray="6.2 6.2"
        strokeLinecap="round"
        strokeWidth="2"
      />
      <path
        className="chat-q-liuyi-radar-star"
        d="M21.6 14.2C21.6 18.4 18.4 21.6 14.2 21.6C18.4 21.6 21.6 24.8 21.6 29C21.6 24.8 24.8 21.6 29 21.6C24.8 21.6 21.6 18.4 21.6 14.2Z"
        fill="#fff"
      />
    </svg>
  );
}

function PrivateActionHeartIcon() {
  return (
    <svg
      aria-hidden="true"
      className="group-agent-action-svg"
      fill="none"
      viewBox="0 0 20 20"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M15.8333 11.6667C17.075 10.45 18.3333 8.99167 18.3333 7.08333C18.3333 5.86776 17.8504 4.70197 16.9909 3.84243C16.1314 2.98289 14.9656 2.5 13.75 2.5C12.2833 2.5 11.25 2.91667 10 4.16667C8.75 2.91667 7.71667 2.5 6.25 2.5C5.03442 2.5 3.86864 2.98289 3.00909 3.84243C2.14955 4.70197 1.66667 5.86776 1.66667 7.08333C1.66667 9 2.91667 10.4583 4.16667 11.6667L10 17.5L15.8333 11.6667Z"
        stroke="#FF3B30"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.73333"
      />
    </svg>
  );
}
const PRIVATE_AGENT_MENU_CLOSE_MS = 430;
const PRIVATE_AGENT_HISTORY_GUIDE_TEXT =
  "只要是有关你们对话的内容，就算记不清楚，也可以向我提问哦！";
let privateEntryTourSeen = false;

const toolbarIcons = [
  {
    label: "语音",
    segments: [
      { src: imgVector, box: "absolute inset-[8.33%_37.5%_37.5%_37.5%]", inner: "absolute inset-[-7.69%_-16.67%]" },
      { src: imgVector1, box: "absolute inset-[41.67%_20.83%_20.83%_20.83%]", inner: "absolute inset-[-11.11%_-7.14%]" },
      { src: imgVector2, box: "absolute bottom-[8.33%] left-1/2 right-1/2 top-[79.17%]", inner: "absolute inset-[-33.33%_-1px]" },
    ],
  },
  {
    label: "图片",
    segments: [
      { src: imgVector3, box: "absolute inset-[12.5%]", inner: "absolute inset-[-5.56%]" },
      { src: imgVector4, box: "absolute inset-[29.17%_54.17%_54.17%_29.17%]", inner: "absolute inset-[-25%]" },
      { src: imgVector5, box: "absolute bottom-[12.5%] left-1/4 right-[12.5%] top-[47.2%]", inner: "absolute inset-[-10.34%_-6.67%]" },
    ],
  },
  {
    label: "相机",
    segments: [
      { src: imgVector6, box: "absolute inset-[16.67%_8.33%]", inner: "absolute inset-[-6.25%_-5%]" },
      { src: imgVector7, box: "absolute inset-[41.67%_37.5%_33.33%_37.5%]", inner: "absolute inset-[-16.67%]" },
    ],
  },
  {
    label: "发送",
    segments: [
      { src: imgVector8, box: "absolute inset-[8.32%_8.32%_8.33%_8.33%]", inner: "absolute inset-[-5%]" },
      { src: imgVector9, box: "absolute inset-[8.95%_8.94%_45.47%_45.47%]", inner: "absolute inset-[-9.14%]" },
    ],
  },
  {
    label: "表情",
    segments: [
      { src: imgVector10, box: "absolute inset-[8.33%]", inner: "absolute inset-[-5%]" },
      { src: imgVector11, box: "absolute inset-[58.33%_33.33%_33.33%_33.33%]", inner: "absolute inset-[-50%_-12.5%]" },
      { src: imgVector12, box: "absolute inset-[37.5%_62.46%_62.5%_37.5%]", inner: "absolute inset-[-1px_-9999.77%]" },
      { src: imgVector12, box: "absolute inset-[37.5%_37.46%_62.5%_62.5%]", inner: "absolute inset-[-1px_-9999.77%]" },
    ],
  },
  {
    label: "更多",
    segments: [
      { src: imgVector13, box: "absolute bottom-1/2 left-[20.83%] right-[20.83%] top-1/2", inner: "absolute inset-[-1px_-7.14%]" },
      { src: imgVector14, box: "absolute bottom-[20.83%] left-1/2 right-1/2 top-[20.83%]", inner: "absolute inset-[-7.14%_-1px]" },
    ],
  },
];

function formatNowTime() {
  return new Date().toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    hour12: false,
    minute: "2-digit",
  });
}

function setContainerScrollTop(container, top, behavior = "auto") {
  const maxTop = Math.max(0, container.scrollHeight - container.clientHeight);
  const nextTop = Math.max(0, Math.min(top, maxTop));

  if (behavior === "auto") {
    const previousScrollBehavior = container.style.scrollBehavior;
    container.style.scrollBehavior = "auto";
    container.scrollTop = nextTop;
    container.style.scrollBehavior = previousScrollBehavior;
    return;
  }

  container.scrollTo({ behavior, top: nextTop });
}

function getLastMessageElement(container) {
  const messageElements = container?.querySelectorAll(".game-intern-message");
  return messageElements?.[messageElements.length - 1] ?? null;
}

function scrollLatestMessageAboveInput(container, inputBar, behavior = "auto") {
  if (!container) return;

  const latestMessage = getLastMessageElement(container);
  if (!latestMessage || !inputBar) {
    setContainerScrollTop(container, container.scrollHeight, behavior);
    return;
  }

  const targetBottom = inputBar.getBoundingClientRect().top - 10;
  const latestBottom = latestMessage.getBoundingClientRect().bottom;
  setContainerScrollTop(container, container.scrollTop + latestBottom - targetBottom, behavior);

  if (behavior !== "auto") return;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const delta = latestMessage.getBoundingClientRect().bottom - targetBottom;
    if (Math.abs(delta) <= 0.5) break;
    setContainerScrollTop(container, container.scrollTop + delta, "auto");
  }
}

function scrollTargetInContainer(container, target, behavior = "smooth") {
  if (!container || !target) return;

  const containerRect = container.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  const targetTop = targetRect.top - containerRect.top + container.scrollTop;
  const top = targetTop - (container.clientHeight - targetRect.height) / 2;
  setContainerScrollTop(container, top, behavior);
}

function getPinyinCandidates(input) {
  const key = input.toLowerCase();
  return PINYIN_CANDIDATES[key] ?? (key ? [input] : []);
}

function ToolbarButton({ icon }) {
  return (
    <span aria-label={icon.label} className="game-intern-tool" role="img">
      <span className="game-intern-tool-icon">
        {icon.segments.map((segment, index) => (
          <span className={segment.box} key={`${icon.label}-${index}`}>
            <span className={segment.inner}>
              <img alt="" className="block max-w-none size-full" src={segment.src} />
            </span>
          </span>
        ))}
      </span>
    </span>
  );
}

function privateTimeParts(time) {
  const text = String(time ?? "").trim();
  if (!text) return null;

  const fullMatch = /^(\d{1,2})月(\d{1,2})日\s+(\d{1,2}):(\d{2})$/.exec(text);
  if (fullMatch) {
    const [, month, day, hour, minute] = fullMatch.map(Number);
    return {
      dayKey: `${month}-${day}`,
      minuteOfTimeline: (month * 31 + day) * 1440 + hour * 60 + minute,
      text,
    };
  }

  const clockMatch = /^(\d{1,2}):(\d{2})$/.exec(text);
  if (clockMatch) {
    const [, hour, minute] = clockMatch.map(Number);
    return {
      dayKey: "today",
      minuteOfTimeline: hour * 60 + minute,
      text,
    };
  }

  return {
    dayKey: text,
    minuteOfTimeline: null,
    text,
  };
}

function shouldShowPrivateTime(messages, message, index) {
  const current = privateTimeParts(message.time);
  if (!current) return false;
  if (index === 0) return true;

  const previous = privateTimeParts(messages[index - 1]?.time);
  if (!previous) return true;
  if (current.dayKey !== previous.dayKey) return true;

  if (
    current.minuteOfTimeline !== null &&
    previous.minuteOfTimeline !== null &&
    current.minuteOfTimeline - previous.minuteOfTimeline >= 90
  ) {
    return true;
  }

  return false;
}

function PrivateMessage({ avatar, id, isHighlighted, message, userAvatar }) {
  const isMine = message.sender === "Cheese" || message.isMine;

  return (
    <div
      className={`game-intern-message ${isMine ? "game-intern-message-mine" : ""} ${
        isHighlighted ? "game-intern-msg-highlight" : ""
      }`}
      id={id}
    >
      {!isMine && <img alt="" className="game-intern-avatar" src={avatar} />}
      <div className="game-intern-message-body">
        {!isMine && (
          <div className="game-intern-sender-row">
            <span>{message.sender}</span>
          </div>
        )}
        <div
          className={`game-intern-bubble ${isMine ? "game-intern-bubble-mine" : ""}`}
          style={getChatBubbleStyle(message.text)}
        >
          {message.text}
        </div>
      </div>
      {isMine && (
        <img alt="我" className="game-intern-avatar game-intern-avatar-mine" src={userAvatar} />
      )}
    </div>
  );
}

export default function DataDrivenPrivateChat({
  avatar,
  demoMode = false,
  messages,
  onOpenPrivateAgent = () => {},
  threadId = "private-chat",
  title,
  userAvatar,
}) {
  const scrollRef = useRef(null);
  const inputBarRef = useRef(null);
  const autoQaRequestRef = useRef(0);
  const agentQuickMenuCloseTimerRef = useRef(null);
  const suppressLatestScrollUntilRef = useRef(0);
  const [highlightId, setHighlightId] = useState(null);
  const [localMessages, setLocalMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [composition, setComposition] = useState("");
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [keyboardUppercase, setKeyboardUppercase] = useState(false);
  const [autoQa, setAutoQa] = useState(null);
  const [agentQuickMenuOpen, setAgentQuickMenuOpen] = useState(false);
  const [agentQuickMenuVisible, setAgentQuickMenuVisible] = useState(false);
  const [privateTourVisible, setPrivateTourVisible] = useState(
    () => !demoMode && !privateEntryTourSeen,
  );
  const displayMessages = useMemo(
    () => [...messages, ...localMessages],
    [localMessages, messages],
  );

  const getMessageId = useCallback(
    (message, index) => message.id ?? `${threadId}-${index}`,
    [threadId],
  );

  useEffect(() => {
    if (demoMode && privateTourVisible) {
      setPrivateTourVisible(false);
    }
  }, [demoMode, privateTourVisible]);

  const scrollToLatest = useCallback((behavior = "auto") => {
    const el = scrollRef.current;
    if (!el) return;
    setContainerScrollTop(el, el.scrollHeight, behavior);
  }, []);

  const scrollLatestAboveInput = useCallback((behavior = "auto") => {
    scrollLatestMessageAboveInput(scrollRef.current, inputBarRef.current, behavior);
  }, []);

  const scrollToMessage = useCallback((messageId, behavior = "smooth") => {
    const el = document.getElementById(messageId);
    if (!el) return;
    scrollTargetInContainer(scrollRef.current, el, behavior);
    setHighlightId(messageId);
    window.setTimeout(() => setHighlightId(null), 2000);
  }, []);

  const runAutoQa = useCallback(
    async (question, historyMessages) => {
      const requestId = autoQaRequestRef.current + 1;
      autoQaRequestRef.current = requestId;

      if (!hasAutoQaQuestionKeyword(question)) {
        setAutoQa(null);
        return;
      }

      const messagesWithIds = historyMessages.map((message, index) => ({
        ...message,
        id: getMessageId(message, index),
      }));
      const evidence = findAutoQaEvidence({
        fallbackPrefix: threadId,
        messages: messagesWithIds,
        question,
      });
      if (!evidence) {
        setAutoQa(null);
        return;
      }

      setAutoQa({
        id: `auto-qa-loading-${threadId}-${Date.now()}`,
        status: "loading",
      });
      const fallbackResult = createAutoQaFallbackSuggestion({
        evidence,
        question,
        threadId,
      });
      const fallbackTimer = fallbackResult
        ? window.setTimeout(() => {
            if (autoQaRequestRef.current === requestId) {
              setAutoQa(fallbackResult);
            }
          }, 2200)
        : null;

      const result = await createAutoQaSuggestion({
        fallbackPrefix: threadId,
        messages: messagesWithIds,
        question,
        threadId,
        threadTitle: title,
        threadType: "private",
      });
      if (fallbackTimer) {
        window.clearTimeout(fallbackTimer);
      }

      if (autoQaRequestRef.current === requestId) {
        setAutoQa(result ?? fallbackResult);
      }
    },
    [getMessageId, threadId, title],
  );

  const jumpToAutoQaSource = useCallback(() => {
    if (!autoQa?.anchorMessageId) return;

    suppressLatestScrollUntilRef.current = Date.now() + 1400;
    setKeyboardOpen(false);
    window.requestAnimationFrame(() => scrollToMessage(autoQa.anchorMessageId, "auto"));
    [180, 520, 900, 1280].forEach((delay) => {
      window.setTimeout(() => scrollToMessage(autoQa.anchorMessageId, "auto"), delay);
    });
  }, [autoQa, scrollToMessage]);

  const closeAgentQuickMenu = useCallback((options = {}) => {
    if (agentQuickMenuCloseTimerRef.current) {
      window.clearTimeout(agentQuickMenuCloseTimerRef.current);
      agentQuickMenuCloseTimerRef.current = null;
    }

    setAgentQuickMenuOpen(false);

    if (options.immediate) {
      setAgentQuickMenuVisible(false);
      return;
    }

    agentQuickMenuCloseTimerRef.current = window.setTimeout(() => {
      setAgentQuickMenuVisible(false);
      agentQuickMenuCloseTimerRef.current = null;
    }, PRIVATE_AGENT_MENU_CLOSE_MS);
  }, []);

  const openAgentQuickMenu = useCallback(() => {
    if (agentQuickMenuCloseTimerRef.current) {
      window.clearTimeout(agentQuickMenuCloseTimerRef.current);
      agentQuickMenuCloseTimerRef.current = null;
    }

    setAgentQuickMenuVisible(true);
    setAgentQuickMenuOpen(true);
  }, []);

  const completePrivateTour = useCallback(() => {
    privateEntryTourSeen = true;
    setPrivateTourVisible(false);
  }, []);

  useLayoutEffect(() => {
    setLocalMessages([]);
    setDraft("");
    setComposition("");
    setKeyboardOpen(false);
    setKeyboardUppercase(false);
    setAutoQa(null);
    setHighlightId(null);
    closeAgentQuickMenu({ immediate: true });
    requestAnimationFrame(() => scrollToLatest("auto"));
  }, [closeAgentQuickMenu, scrollToLatest, title]);

  useEffect(
    () => () => {
      if (agentQuickMenuCloseTimerRef.current) {
        window.clearTimeout(agentQuickMenuCloseTimerRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    if (!keyboardOpen) {
      if (Date.now() < suppressLatestScrollUntilRef.current) return undefined;
      requestAnimationFrame(() => scrollToLatest("auto"));
      return undefined;
    }

    const frame = requestAnimationFrame(() => scrollLatestAboveInput("smooth"));
    const timers = [120, 320, 460].map((delay) =>
      window.setTimeout(() => scrollLatestAboveInput("auto"), delay),
    );

    return () => {
      cancelAnimationFrame(frame);
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [displayMessages.length, keyboardOpen, scrollLatestAboveInput, scrollToLatest]);

  const openKeyboard = useCallback(() => {
    setKeyboardOpen(true);
    closeAgentQuickMenu();
    requestAnimationFrame(() => scrollLatestAboveInput("smooth"));
  }, [closeAgentQuickMenu, scrollLatestAboveInput]);

  const handleChatAreaClick = useCallback(() => {
    if (keyboardOpen) {
      setKeyboardOpen(false);
    }
    closeAgentQuickMenu();
  }, [closeAgentQuickMenu, keyboardOpen]);

  const commitText = useCallback((text) => {
    setDraft((current) => `${current}${text}`);
    setComposition("");
  }, []);

  const handleCandidateSelect = useCallback((candidate) => {
    commitText(candidate);
  }, [commitText]);

  const handleVirtualKeyPress = useCallback((key) => {
    openKeyboard();
    setComposition((current) => `${current}${key.toLowerCase()}`);
  }, [openKeyboard]);

  const handleVirtualSpace = useCallback(() => {
    if (composition) {
      commitText(getPinyinCandidates(composition)[0]);
      return;
    }
    setDraft((current) => `${current} `);
  }, [commitText, composition]);

  const handleVirtualBackspace = useCallback(() => {
    if (composition) {
      setComposition((current) => current.slice(0, -1));
      return;
    }
    setDraft((current) => current.slice(0, -1));
  }, [composition]);

  const handleReturnKey = useCallback(() => {
    if (composition) {
      commitText(getPinyinCandidates(composition)[0]);
    }
  }, [commitText, composition]);

  const handleSendMessage = useCallback((event) => {
    event.preventDefault();
    const text = `${draft}${composition ? getPinyinCandidates(composition)[0] : ""}`.trim();
    if (!text) return;
    const historyMessages = messages;

    setLocalMessages((current) => [
      ...current,
      {
        id: `private-mine-${Date.now()}`,
        isMine: true,
        sender: "Cheese",
        text,
        time: formatNowTime(),
      },
    ]);
    setDraft("");
    setComposition("");
    void runAutoQa(text, historyMessages);
    requestAnimationFrame(() => scrollLatestAboveInput("smooth"));
    [100, 320].forEach((delay) => {
      window.setTimeout(() => scrollLatestAboveInput("auto"), delay);
    });
  }, [composition, draft, messages, runAutoQa, scrollLatestAboveInput]);

  const handleAgentClick = useCallback(() => {
    if (privateTourVisible) {
      completePrivateTour();
      return;
    }

    if (agentQuickMenuOpen) {
      closeAgentQuickMenu();
      return;
    }

    openAgentQuickMenu();
  }, [agentQuickMenuOpen, closeAgentQuickMenu, completePrivateTour, openAgentQuickMenu, privateTourVisible]);

  const handleAgentAction = useCallback(
    (action) => {
      closeAgentQuickMenu();
      setKeyboardOpen(false);
      onOpenPrivateAgent?.(threadId, {
        actionId: action.id,
        prompt: action.prompt,
      });
    },
    [closeAgentQuickMenu, onOpenPrivateAgent, threadId],
  );
  const visiblePrivateTour = !demoMode && privateTourVisible;

  return (
    <div className="game-intern-root" data-name={`私聊-${title}`}>
      <div className="game-intern-phone">
        <div
          className={`game-intern-screen private-chat-screen ${
            keyboardOpen ? "is-keyboard-open" : ""
          } ${
            visiblePrivateTour ? "is-tour-active" : ""
          }`}
        >
          <header className="game-intern-header">
            <div className="game-intern-header-main">
              <img alt="" className="game-intern-back-icon" src={imgIcon} />
              <div className="game-intern-title-block">
                <div className="game-intern-title">{title}</div>
              </div>
            </div>
            <div className="game-intern-header-actions">
              <button
                aria-expanded={agentQuickMenuOpen}
                aria-label={agentQuickMenuOpen ? "关闭 Q留意快捷入口" : "打开 Q留意快捷入口"}
                className={`chat-q-liuyi-entry is-radar-entry ${
                  visiblePrivateTour ? "is-tour-highlight" : ""
                } ${
                  agentQuickMenuOpen ? "is-menu-open" : ""
                } ${
                  agentQuickMenuVisible && !agentQuickMenuOpen ? "is-menu-closing" : ""
                }`}
                onClick={(event) => {
                  event.stopPropagation();
                  handleAgentClick();
                }}
                type="button"
              >
                <PrivateChatRadarIcon />
              </button>
              <img alt="" className="game-intern-menu-icon" src={imgIcon1} />
            </div>
          </header>

          <main
            className={`game-intern-chat-scroll private-chat-scroll ${
              agentQuickMenuOpen ? "is-agent-menu-blurred" : ""
            }`}
            onClick={keyboardOpen || agentQuickMenuVisible ? handleChatAreaClick : undefined}
            ref={scrollRef}
          >
            {displayMessages.map((message, index) => {
              const messageId = getMessageId(message, index);
              return (
                <div key={messageId}>
                  {shouldShowPrivateTime(displayMessages, message, index) && (
                    <div className="game-intern-time-separator">{message.time}</div>
                  )}
                  <PrivateMessage
                    avatar={avatar}
                    id={messageId}
                    isHighlighted={messageId === highlightId}
                    message={message}
                    userAvatar={userAvatar}
                  />
                </div>
              );
            })}
          </main>

          {autoQa && (
            <AutoQaPopover
              answer={autoQa.answer}
              isLoading={autoQa.status === "loading"}
              isPrivate
              onDismiss={() => setAutoQa(null)}
              onJump={jumpToAutoQaSource}
            />
          )}

          {agentQuickMenuVisible && !visiblePrivateTour && (
            <>
              <button
                aria-label="关闭 Q留意快捷入口"
                className={`group-agent-action-scrim ${
                  agentQuickMenuOpen ? "is-open" : "is-closing"
                }`}
                onClick={closeAgentQuickMenu}
                type="button"
              />
              <div
                aria-label="Q留意快捷操作"
                className={`group-agent-action-menu private-agent-action-menu ${
                  agentQuickMenuOpen ? "is-open" : "is-closing"
                } ${
                  autoQa ? "is-auto-qa-active" : ""
                }`}
                onClick={(event) => event.stopPropagation()}
                role="menu"
              >
                {PRIVATE_AGENT_ACTIONS.map((action) => (
                  <button
                    className={`group-agent-action-bubble is-${action.id}`}
                    key={action.id}
                    onClick={() => handleAgentAction(action)}
                    role="menuitem"
                    type="button"
                  >
                    <span className="group-agent-action-label">{action.label}</span>
                    <span className="group-agent-action-icon">
                      {action.iconType === "heart" ? (
                        <PrivateActionHeartIcon />
                      ) : (
                        <img alt="" src={action.icon} />
                      )}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}

          <footer className="game-intern-input-bar" ref={inputBarRef}>
            <form className="game-intern-input-form" onClick={openKeyboard} onSubmit={handleSendMessage}>
              <input
                className="game-intern-input-field"
                onChange={(event) => {
                  setDraft(event.target.value);
                  setComposition("");
                }}
                onClick={openKeyboard}
                onFocus={openKeyboard}
                onPointerDown={openKeyboard}
                placeholder="发消息..."
                value={`${draft}${composition}`}
              />
              {(draft.trim() || composition.trim()) && (
                <button className="game-intern-send-inline" type="submit">
                  发送
                </button>
              )}
            </form>
            <div className="game-intern-tool-row">
              {toolbarIcons.map((icon) => (
                <ToolbarButton icon={icon} key={icon.label} />
              ))}
            </div>
          </footer>

          {keyboardOpen && (
            <div className="group-virtual-keyboard ios-keyboard">
              <div className="group-keyboard-suggestion-row ios-keyboard-suggestions">
                <div className="ios-keyboard-suggestion-items">
                  {(composition
                    ? [...new Set([...getPinyinCandidates(composition), ...QUICK_CHINESE_SUGGESTIONS])]
                    : QUICK_CHINESE_SUGGESTIONS
                  )
                    .slice(0, 3)
                    .map((suggestion, index, array) => (
                      <div className="ios-keyboard-suggestion-cell" key={suggestion}>
                        <button
                          className="group-keyboard-candidate ios-keyboard-suggestion"
                          onClick={() => handleCandidateSelect(suggestion)}
                          type="button"
                        >
                          {suggestion}
                        </button>
                        {index < array.length - 1 && (
                          <span aria-hidden="true" className="ios-keyboard-divider" />
                        )}
                      </div>
                    ))}
                </div>
                <button
                  className="group-keyboard-dismiss ios-keyboard-done"
                  onClick={() => setKeyboardOpen(false)}
                  type="button"
                >
                  完成
                </button>
              </div>

              <div className="ios-keyboard-rows">
                <div className="ios-keyboard-row ios-keyboard-row-letters">
                  {PINYIN_KEY_ROWS[0].map((key) => (
                    <button
                      aria-label={`输入拼音字母 ${key}`}
                      className="group-keyboard-letter ios-keyboard-key"
                      key={key}
                      onClick={() => handleVirtualKeyPress(key)}
                      type="button"
                    >
                      {keyboardUppercase ? key.toUpperCase() : key}
                    </button>
                  ))}
                </div>
                <div className="ios-keyboard-row ios-keyboard-row-letters ios-keyboard-row-secondary">
                  {PINYIN_KEY_ROWS[1].map((key) => (
                    <button
                      aria-label={`输入拼音字母 ${key}`}
                      className="group-keyboard-letter ios-keyboard-key"
                      key={key}
                      onClick={() => handleVirtualKeyPress(key)}
                      type="button"
                    >
                      {keyboardUppercase ? key.toUpperCase() : key}
                    </button>
                  ))}
                </div>
                <div className="ios-keyboard-row ios-keyboard-row-third">
                  <button
                    aria-label="切换大小写"
                    className={`group-keyboard-backspace ios-keyboard-shift ${keyboardUppercase ? "is-active" : ""}`}
                    onClick={() => setKeyboardUppercase((current) => !current)}
                    type="button"
                  >
                    ⇧
                  </button>
                  <div className="ios-keyboard-row-letters">
                    {PINYIN_KEY_ROWS[2].map((key) => (
                      <button
                        aria-label={`输入拼音字母 ${key}`}
                        className="group-keyboard-letter ios-keyboard-key"
                        key={key}
                        onClick={() => handleVirtualKeyPress(key)}
                        type="button"
                      >
                        {keyboardUppercase ? key.toUpperCase() : key}
                      </button>
                    ))}
                  </div>
                  <button
                    aria-label="删除拼音"
                    className="group-keyboard-backspace ios-keyboard-delete"
                    onClick={handleVirtualBackspace}
                    type="button"
                  >
                    ⌫
                  </button>
                </div>
                <div className="ios-keyboard-row ios-keyboard-row-bottom">
                  <button className="ios-keyboard-switch" type="button">
                    123
                  </button>
                  <button className="ios-keyboard-space" onClick={handleVirtualSpace} type="button">
                    空格
                  </button>
                  <button className="ios-keyboard-return" onClick={handleReturnKey} type="button">
                    换行
                  </button>
                </div>
              </div>

              <div className="ios-keyboard-accessories" aria-hidden="true">
                <img alt="" className="ios-keyboard-accessory-icon" src={imgKeyboardEmoji} />
                <img alt="" className="ios-keyboard-accessory-icon ios-keyboard-accessory-mic" src={imgKeyboardMic} />
              </div>
            </div>
          )}

          {visiblePrivateTour && (
            <>
              <button
                aria-label="关闭私聊 Q留意引导"
                className="group-agent-tour-mask private-agent-tour-mask"
                onClick={completePrivateTour}
                type="button"
              />
              <button
                aria-label="继续私聊 Q留意引导"
                className="chat-q-liuyi-tour-entry private-chat-q-liuyi-tour-entry"
                onClick={completePrivateTour}
                type="button"
              >
                <img alt="" src={imgQLiuyiSpark} />
              </button>
              <div className="group-agent-tour-bubble private-agent-tour-bubble chat-q-liuyi-tip">
                {PRIVATE_AGENT_HISTORY_GUIDE_TEXT}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
