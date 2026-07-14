import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AGENT_QUICK_PROMPTS } from "../data/agentQuickPrompts";
import {
  PRIVATE_SPECIAL_ATTENTION_RECORDS_TOUR_ID,
  hasTourBeenSeen,
  markTourSeen,
} from "./tourSeenState";

const imgQLiuyiSpark = "/figma-assets/q-liuyi/actions/spark-24.svg";
const imgUserAvatar = "/figma-assets/412271bd7600c4826a6bc9bee40a6fddc7e73b5f.png";
const PRIVATE_SPECIAL_ATTENTION_RECORDS_TOUR_FALLBACK = {
  centerX: 342,
  centerY: 60,
  height: 34,
  left: 325,
  top: 43,
  width: 34,
};

function parseInlineMarkdown(text, keyPrefix) {
  const nodes = [];
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g;
  let lastIndex = 0;
  let matchIndex = 0;

  for (const match of text.matchAll(pattern)) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-inline-${matchIndex}`;
    if (token.startsWith("`")) {
      nodes.push(
        <code className="agent-markdown-inline-code" key={key}>
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith("**")) {
      nodes.push(
        <strong key={key}>
          {parseInlineMarkdown(token.slice(2, -2), `${key}-strong`)}
        </strong>,
      );
    } else {
      const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(token);
      if (linkMatch) {
        nodes.push(
          <a
            href={linkMatch[2]}
            key={key}
            rel="noreferrer"
            target="_blank"
          >
            {parseInlineMarkdown(linkMatch[1], `${key}-link`)}
          </a>,
        );
      } else {
        nodes.push(token);
      }
    }

    lastIndex = match.index + token.length;
    matchIndex += 1;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function softenStreamingMarkdown(text) {
  return text
    .replace(/\*\*/g, "")
    .replace(/`/g, "")
    .replace(/\[([^\]]+)\]\(https?:\/\/[^)\s]*\)?/g, "$1");
}

function MarkdownMessage({ showCursor, text }) {
  const normalizedText = (showCursor ? softenStreamingMarkdown(text) : String(text ?? ""))
    .replace(/\r\n/g, "\n");
  const blocks = [];
  const lines = normalizedText.split("\n");
  let paragraph = [];
  let list = null;
  let codeBlock = null;

  function flushParagraph() {
    if (paragraph.length === 0) return;
    const value = paragraph.join(" ");
    blocks.push({
      text: value,
      type: "paragraph",
    });
    paragraph = [];
  }

  function flushList() {
    if (!list) return;
    blocks.push(list);
    list = null;
  }

  for (const line of lines) {
    const codeFence = /^```/.test(line.trim());
    if (codeFence) {
      if (codeBlock) {
        blocks.push({ text: codeBlock.join("\n"), type: "code" });
        codeBlock = null;
      } else {
        flushParagraph();
        flushList();
        codeBlock = [];
      }
      continue;
    }

    if (codeBlock) {
      codeBlock.push(line);
      continue;
    }

    const trimmed = line.trim();
    if (!trimmed) {
      flushParagraph();
      flushList();
      continue;
    }

    const heading = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (heading) {
      flushParagraph();
      flushList();
      blocks.push({
        level: heading[1].length,
        text: heading[2],
        type: "heading",
      });
      continue;
    }

    const bullet = /^[-*]\s+(.+)$/.exec(trimmed);
    const ordered = /^\d+[.)]\s+(.+)$/.exec(trimmed);
    if (bullet || ordered) {
      flushParagraph();
      const orderedList = Boolean(ordered);
      if (!list || list.ordered !== orderedList) {
        flushList();
        list = { items: [], ordered: orderedList, type: "list" };
      }
      list.items.push((bullet || ordered)[1]);
      continue;
    }

    const quote = /^>\s+(.+)$/.exec(trimmed);
    if (quote) {
      flushParagraph();
      flushList();
      blocks.push({ text: quote[1], type: "quote" });
      continue;
    }

    paragraph.push(trimmed);
  }

  if (codeBlock) {
    blocks.push({ text: codeBlock.join("\n"), type: "code" });
  }
  flushParagraph();
  flushList();

  if (blocks.length === 0) return null;

  return (
    <div className="agent-markdown">
      {blocks.map((block, index) => {
        const key = `md-${index}`;
        if (block.type === "heading") {
          const HeadingTag = block.level === 1 ? "h3" : "h4";
          return (
            <HeadingTag key={key}>
              {parseInlineMarkdown(block.text, key)}
            </HeadingTag>
          );
        }
        if (block.type === "list") {
          const ListTag = block.ordered ? "ol" : "ul";
          return (
            <ListTag key={key}>
              {block.items.map((item, itemIndex) => (
                <li key={`${key}-${itemIndex}`}>
                  {parseInlineMarkdown(item, `${key}-${itemIndex}`)}
                </li>
              ))}
            </ListTag>
          );
        }
        if (block.type === "code") {
          return (
            <pre className="agent-markdown-code" key={key}>
              <code>{block.text}</code>
            </pre>
          );
        }
        if (block.type === "quote") {
          return (
            <blockquote key={key}>
              {parseInlineMarkdown(block.text, key)}
            </blockquote>
          );
        }
        return (
          <p key={key}>
            {parseInlineMarkdown(block.text, key)}
          </p>
        );
      })}
      {showCursor && <span className="agent-stream-cursor" />}
    </div>
  );
}

function TypingIndicator({ text }) {
  return (
    <span className="agent-typing-indicator">
      {text}
      <span className="agent-typing-dots" aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
    </span>
  );
}

function QLiuyiBrandIcon({ className = "" }) {
  return (
    <span className={`q-liuyi-brand-icon ${className}`} aria-hidden="true">
      <img alt="" src={imgQLiuyiSpark} />
    </span>
  );
}

function normalizeTodoToneClass(tone) {
  return ["urgent", "pending", "normal"].includes(tone) ? tone : "pending";
}

function QLiuyiTodoResult({ card }) {
  const items = Array.isArray(card?.items) ? card.items : [];
  const hasTodoItems = items.length > 0;
  const secondaryActions = !hasTodoItems
    ? ["不够准确？"]
    : Array.isArray(card?.secondaryActions) && card.secondaryActions.length > 0
      ? card.secondaryActions.slice(0, 2)
      : ["不够准确？", "创建日程"];

  return (
    <div className="q-liuyi-todo-result">
      <div className="q-liuyi-result-glow" aria-hidden="true" />
      <p className="q-liuyi-result-intro">
        {card?.intro ?? "我为你提取了下面这些待办："}
      </p>
      <div className="q-liuyi-todo-list">
        {hasTodoItems ? items.map((item, index) => {
          const tone = normalizeTodoToneClass(item.tone);
          return (
          <article className="q-liuyi-todo-card" key={`${item.title}-${index}`}>
            <div className="q-liuyi-todo-heading">
              <span className={`q-liuyi-todo-badge is-${tone}`}>
                {tone === "urgent" && <span aria-hidden="true" />}
                {item.statusLabel ?? "待处理"}
              </span>
              <strong>{item.title ?? "待办事项"}</strong>
            </div>
            <p>{item.description}</p>
            <button
              className={`q-liuyi-todo-action ${
                tone === "pending" ? "is-primary" : ""
              }`}
              type="button"
            >
              {item.actionLabel ?? "去处理"}
              {tone === "urgent" && <span aria-hidden="true">↗</span>}
            </button>
          </article>
          );
        }) : (
          <div className="q-liuyi-todo-empty">暂未发现明确待办</div>
        )}
      </div>
      <div className={`q-liuyi-result-actions ${!hasTodoItems ? "is-centered" : ""}`}>
        {secondaryActions.map((action) => (
          <button key={action} type="button">{action}</button>
        ))}
      </div>
    </div>
  );
}

function QLiuyiAttentionRecordsPage({ records }) {
  const [sections, setSections] = useState(() =>
    Array.isArray(records?.sections)
      ? records.sections.map((section) => ({
          ...section,
          items: Array.isArray(section.items) ? [...section.items] : [],
        }))
      : [],
  );

  useEffect(() => {
    setSections(
      Array.isArray(records?.sections)
        ? records.sections.map((section) => ({
            ...section,
            items: Array.isArray(section.items) ? [...section.items] : [],
          }))
        : [],
    );
  }, [records]);

  function removeRecordItem(sectionTitle, itemValue) {
    setSections((currentSections) =>
      currentSections
        .map((section) =>
          section.title === sectionTitle
            ? {
                ...section,
                items: section.items.filter((item) => item !== itemValue),
              }
            : section,
        )
        .filter((section) => section.items.length > 0),
    );
  }

  return (
    <section className="q-liuyi-attention-records-page" aria-label={records?.title}>
      <h2>
        <span>有关</span>
        {records?.avatar ? (
          <img
            alt=""
            className="q-liuyi-attention-record-avatar"
            src={records.avatar}
          />
        ) : null}
        <span>{records?.subjectName ?? "TA"}的特别留意记忆：</span>
      </h2>
      {sections.length > 0 ? (
        <div className="q-liuyi-attention-records-list">
          {sections.map((section) => (
            <article className="q-liuyi-attention-record-card" key={section.title}>
              <h3>{section.title}</h3>
              <ol>
                {section.items.map((item) => (
                  <li key={item}>
                    <span>{item}</span>
                    <button
                      aria-label={`删除${item}`}
                      className="q-liuyi-attention-record-delete"
                      onClick={() => removeRecordItem(section.title, item)}
                      type="button"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ol>
            </article>
          ))}
        </div>
      ) : (
        <div className="q-liuyi-attention-record-card q-liuyi-attention-record-empty">
          暂时还没有留意记录。
        </div>
      )}
    </section>
  );
}

export default function AgentChatScreen({
  attentionRecords,
  assistantAvatar = "AI",
  draft,
  headerTitle,
  hideInput = false,
  inputPlaceholder = "问问最近聊了什么...",
  linkedGroupTitle,
  loading,
  loadingText = "正在读取最近聊天记录并思考...",
  menuItems,
  messages = [],
  onClearPreferences,
  onDraftChange = () => {},
  onOpenSettingsMenu,
  onSend = () => {},
  showAttentionRecordsMenuItem = false,
  title = "QQ Agent",
  variant = "default",
}) {
  const scrollRef = useRef(null);
  const screenRef = useRef(null);
  const moreButtonRef = useRef(null);
  const isQLiuyi = variant === "q-liuyi";
  const hasAttentionRecords = isQLiuyi && Boolean(attentionRecords);
  const shouldOfferAttentionRecordsTour =
    isQLiuyi && showAttentionRecordsMenuItem && !hasAttentionRecords;
  const [attentionRecordsTourVisible, setAttentionRecordsTourVisible] = useState(
    () =>
      shouldOfferAttentionRecordsTour &&
      !hasTourBeenSeen(PRIVATE_SPECIAL_ATTENTION_RECORDS_TOUR_ID),
  );
  const [attentionRecordsTourTarget, setAttentionRecordsTourTarget] = useState(
    PRIVATE_SPECIAL_ATTENTION_RECORDS_TOUR_FALLBACK,
  );
  const qLiuyiMenuItems = Array.isArray(menuItems)
    ? menuItems
    : [
        ...(showAttentionRecordsMenuItem
          ? [{ action: "attention-records", label: "留意记录" }]
          : []),
        { action: "settings", label: "Q留意设置" },
        { action: "clear", label: "清空偏好记录" },
        { action: "about", label: "关于 Q留意" },
      ];
  const [menuOpen, setMenuOpen] = useState(false);
  const hasUserMessages = messages.some((message) => message.role === "user");
  const visibleMessages =
    isQLiuyi && hasUserMessages
      ? messages.filter((message) => !String(message.id).includes("welcome"))
      : messages;
  const displayInputPlaceholder = isQLiuyi ? "继续追问 Q留意..." : inputPlaceholder;

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, loading]);

  useEffect(() => {
    if (!shouldOfferAttentionRecordsTour) {
      setAttentionRecordsTourVisible(false);
      return;
    }

    if (!hasTourBeenSeen(PRIVATE_SPECIAL_ATTENTION_RECORDS_TOUR_ID)) {
      setAttentionRecordsTourVisible(true);
    }
  }, [shouldOfferAttentionRecordsTour]);

  useLayoutEffect(() => {
    if (!attentionRecordsTourVisible || !screenRef.current || !moreButtonRef.current) return;

    const screenRect = screenRef.current.getBoundingClientRect();
    const scaleX = screenRect.width / screenRef.current.offsetWidth || 1;
    const scaleY = screenRect.height / screenRef.current.offsetHeight || 1;
    const rect = moreButtonRef.current.getBoundingClientRect();

    setAttentionRecordsTourTarget({
      centerX: (rect.left - screenRect.left + rect.width / 2) / scaleX,
      centerY: (rect.top - screenRect.top + rect.height / 2) / scaleY,
      height: rect.height / scaleY,
      left: (rect.left - screenRect.left) / scaleX,
      top: (rect.top - screenRect.top) / scaleY,
      width: rect.width / scaleX,
    });
  }, [attentionRecordsTourVisible]);

  useEffect(() => {
    if (!menuOpen) return undefined;

    function closeMenu() {
      setMenuOpen(false);
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        closeMenu();
      }
    }

    window.addEventListener("click", closeMenu);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("click", closeMenu);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  function handleSubmit(event) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || loading) return;
    onSend(text);
  }

  function handleQuickPrompt(prompt) {
    if (loading) return;
    onDraftChange("");
    onSend(prompt);
  }

  function runQLiuyiMenuAction(action) {
    if (attentionRecordsTourVisible) {
      markTourSeen(PRIVATE_SPECIAL_ATTENTION_RECORDS_TOUR_ID);
    }
    setAttentionRecordsTourVisible(false);
    setMenuOpen(false);

    if (action === "clear") {
      onClearPreferences?.();
      return;
    }

    onOpenSettingsMenu?.(action);
  }

  function dismissAttentionRecordsTour() {
    markTourSeen(PRIVATE_SPECIAL_ATTENTION_RECORDS_TOUR_ID);
    setAttentionRecordsTourVisible(false);
  }

  function renderAssistantContent(message) {
    if (message.streaming && !message.text) {
      return <TypingIndicator text={loadingText} />;
    }

    if (isQLiuyi && message.card?.type === "todo") {
      return <QLiuyiTodoResult card={message.card} />;
    }

    return (
      <MarkdownMessage
        showCursor={Boolean(message.streaming)}
        text={message.text}
      />
    );
  }

  return (
    <div className="bg-black content-stretch flex flex-col items-start pt-[12px] px-[12px] relative rounded-[60px] shadow-[0px_25px_50px_0px_rgba(0,0,0,0.25)] size-full">
      <div className="bg-white h-[806px] overflow-clip relative rounded-[48px] shrink-0 w-full">
        <div
          className={`agent-chat-screen ${
          isQLiuyi ? "agent-chat-screen-q-liuyi" : ""
        } absolute bg-[#f6f6f6] content-stretch flex flex-col h-[820px] items-start left-[-9px] top-0 w-[375px]`}
          ref={screenRef}
        >
          <div className="agent-chat-header bg-white border-[#e5e7eb] border-b border-solid h-[93px] relative shrink-0 w-full">
            <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex items-center justify-between pb-[13px] pt-[48px] px-[16px] relative size-full">
              {isQLiuyi ? (
                <>
                  <div className="agent-chat-back-visual" aria-hidden="true">
                    <span />
                  </div>
                  <div className="agent-chat-q-liuyi-title">
                    <QLiuyiBrandIcon />
                    <span>{headerTitle ?? "Q留意"}</span>
                  </div>
                </>
              ) : (
                <div className="h-[32px] relative shrink-0 w-[310px]">
                  <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex gap-[12px] items-center relative size-full">
                    <div className="relative shrink-0 size-[24px]">
                      <div className="absolute h-[18px] left-[6px] top-[3px] w-[10px]">
                        <div className="absolute h-[12px] left-[1px] top-[3px] w-[12px] rotate-45 border-b-2 border-l-2 border-[#111827]" />
                      </div>
                    </div>
                    <div className="flex-[274_0_0] h-[32px] min-w-px relative">
                      <div className="absolute h-[25.5px] left-[-10px] top-[3px] w-[274px] overflow-hidden">
                        <p className="absolute font-['Inter:Medium','Noto_Sans_SC:Medium',sans-serif] font-medium leading-[25.5px] left-0 not-italic text-[#0a0a0a] text-[17px] top-[0.5px] tracking-[-0.4316px] whitespace-nowrap">
                          {title}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              {isQLiuyi ? (
                <div
                  className={`agent-chat-more-wrap ${
                    attentionRecordsTourVisible ? "is-attention-records-tour-highlight" : ""
                  }`}
                >
                  <button
                    aria-expanded={menuOpen}
                    aria-label="打开 Q留意菜单"
                    className="agent-chat-more-button agent-chat-more-visual flex h-[24px] w-[24px] items-center justify-center gap-[3px]"
                    onClick={(event) => {
                      event.stopPropagation();
                      if (attentionRecordsTourVisible) {
                        markTourSeen(PRIVATE_SPECIAL_ATTENTION_RECORDS_TOUR_ID);
                        setAttentionRecordsTourVisible(false);
                      }
                      setMenuOpen((current) => !current);
                    }}
                    ref={moreButtonRef}
                    type="button"
                  >
                    <span className="size-[4px] rounded-full bg-[#111827]" />
                    <span className="size-[4px] rounded-full bg-[#111827]" />
                    <span className="size-[4px] rounded-full bg-[#111827]" />
                  </button>
                  {menuOpen && (
                    <div
                      className="q-radar-more-menu agent-chat-more-menu"
                      onClick={(event) => event.stopPropagation()}
                    >
                      {qLiuyiMenuItems.map((item) => (
                        <button
                          key={item.action}
                          onClick={() => runQLiuyiMenuAction(item.action)}
                          type="button"
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="agent-chat-more-visual absolute right-[13px] top-[51px] flex h-[24px] w-[24px] items-center justify-center gap-[3px]">
                  <span className="size-[4px] rounded-full bg-[#111827]" />
                  <span className="size-[4px] rounded-full bg-[#111827]" />
                  <span className="size-[4px] rounded-full bg-[#111827]" />
                </div>
              )}
            </div>
          </div>

          <div className={`agent-chat-area ${
            isQLiuyi ? "agent-chat-area-q-liuyi" : ""
          } ${
            hasAttentionRecords ? "agent-chat-area-q-liuyi-records" : ""
          }`} ref={scrollRef}>
            {hasAttentionRecords ? (
              <QLiuyiAttentionRecordsPage records={attentionRecords} />
            ) : (
              <>
                {isQLiuyi ? (
                  <div className="agent-linked-chat-chip">
                    已为你关联「{linkedGroupTitle ?? "群聊"}」的聊天记录
                  </div>
                ) : (
                  <div className="agent-time-chip">22:41</div>
                )}
                {visibleMessages.map((message) => (
                  <div
                    className={`agent-message-row ${
                      message.role === "user" ? "agent-message-row-user" : ""
                    } ${
                      isQLiuyi ? "agent-message-row-q-liuyi" : ""
                    }`}
                    key={message.id}
                  >
                    {message.role !== "user" ? (
                      isQLiuyi ? (
                        <QLiuyiBrandIcon className="agent-chat-avatar-q-liuyi" />
                      ) : (
                        <div
                          className={`agent-chat-avatar ${
                            assistantAvatar === "🐧" ? "agent-chat-avatar-penguin" : ""
                          }`}
                        >
                          {assistantAvatar}
                        </div>
                      )
                    ) : null}
                    {message.role !== "user" && isQLiuyi ? (
                      <div className="agent-assistant-stack">
                        <div className="agent-assistant-name">Q留意</div>
                        <div
                          className={`agent-chat-bubble agent-chat-bubble-assistant ${
                            message.card?.type === "todo"
                              ? "agent-chat-bubble-q-liuyi-result"
                              : "agent-chat-bubble-q-liuyi-assistant"
                          }`}
                        >
                          {renderAssistantContent(message)}
                        </div>
                        {Array.isArray(message.suggestions) && message.suggestions.length > 0 && (
                          <div className="agent-suggestion-chips" aria-label="你可以这样问我">
                            {message.suggestions.slice(0, 3).map((suggestion) => (
                              <button
                                className="agent-suggestion-chip"
                                disabled={loading}
                                key={suggestion}
                                onClick={() => handleQuickPrompt(suggestion)}
                                type="button"
                              >
                                {suggestion}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div
                        className={`agent-chat-bubble ${
                          message.role === "user"
                            ? "agent-chat-bubble-user"
                            : "agent-chat-bubble-assistant"
                        }`}
                      >
                        {message.role === "user" ? (
                          message.text
                        ) : (
                          renderAssistantContent(message)
                        )}
                      </div>
                    )}
                    {message.role === "user" && isQLiuyi ? (
                      <div className="agent-chat-user-avatar">
                        <img alt="" src={imgUserAvatar} />
                      </div>
                    ) : null}
                  </div>
                ))}
                {loading && !visibleMessages.some((message) => message.streaming) ? (
                  <div className={`agent-message-row ${
                    isQLiuyi ? "agent-message-row-q-liuyi" : ""
                  }`}>
                    {isQLiuyi ? (
                      <QLiuyiBrandIcon className="agent-chat-avatar-q-liuyi" />
                    ) : (
                      <div
                        className={`agent-chat-avatar ${
                          assistantAvatar === "🐧" ? "agent-chat-avatar-penguin" : ""
                        }`}
                      >
                        {assistantAvatar}
                      </div>
                    )}
                    {isQLiuyi ? (
                      <div className="agent-assistant-stack">
                        <div className="agent-assistant-name">Q留意</div>
                        <div className="agent-chat-bubble agent-chat-bubble-assistant agent-chat-bubble-q-liuyi-assistant">
                          <TypingIndicator text={loadingText} />
                        </div>
                      </div>
                    ) : (
                      <div className="agent-chat-bubble agent-chat-bubble-assistant">
                        {loadingText}
                      </div>
                    )}
                  </div>
                ) : null}
              </>
            )}
          </div>

          {!hideInput ? (
            <form className={`agent-input-bar ${
              isQLiuyi ? "agent-input-bar-q-liuyi" : ""
            }`} onSubmit={handleSubmit}>
              {isQLiuyi ? (
                <div className="agent-input-row-q-liuyi">
                  <div className="agent-input-shell">
                    <input
                      aria-label="继续追问 Q留意"
                      className="agent-input"
                      disabled={loading}
                      onChange={(event) => onDraftChange(event.target.value)}
                      placeholder={displayInputPlaceholder}
                      value={draft}
                    />
                    <button
                      aria-label="语音输入"
                      className="agent-input-mic-button"
                      disabled={loading}
                      type="button"
                    >
                      <span />
                    </button>
                  </div>
                  <button
                    aria-label="发送给 Q留意"
                    className="agent-send-button"
                    disabled={!draft.trim() || loading}
                    type="submit"
                  >
                    ↑
                  </button>
                </div>
              ) : (
                <>
                  <div className="agent-quick-prompts" aria-label="预设提问">
                    {AGENT_QUICK_PROMPTS.map((prompt) => (
                      <button
                        className="agent-quick-prompt"
                        disabled={loading}
                        key={prompt}
                        onClick={() => handleQuickPrompt(prompt)}
                        type="button"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                  <div className="agent-input-shell">
                    <input
                      aria-label="给 QQ Agent 发送消息"
                      className="agent-input"
                      disabled={loading}
                      onChange={(event) => onDraftChange(event.target.value)}
                      placeholder={displayInputPlaceholder}
                      value={draft}
                    />
                    <button
                      className="agent-send-button"
                      disabled={!draft.trim() || loading}
                      type="submit"
                    >
                      发送
                    </button>
                  </div>
                  <div className="agent-input-actions" aria-hidden="true">
                    <span>🎙</span>
                    <span>☺</span>
                    <span>＋</span>
                    <span>⌘</span>
                  </div>
                </>
              )}
            </form>
          ) : null}
          {attentionRecordsTourVisible && (
            <>
              <button
                aria-label="关闭特别留意记录引导"
                className="agent-attention-records-tour-mask"
                onClick={dismissAttentionRecordsTour}
                type="button"
              />
              <button
                aria-label="查看所有关于 TA 的特别留意记录"
                className="agent-attention-records-tour-target"
                onClick={dismissAttentionRecordsTour}
                style={{
                  "--target-height": `${attentionRecordsTourTarget.height}px`,
                  "--target-left": `${attentionRecordsTourTarget.left}px`,
                  "--target-top": `${attentionRecordsTourTarget.top}px`,
                  "--target-width": `${attentionRecordsTourTarget.width}px`,
                }}
                type="button"
              />
              <div
                className="agent-attention-records-tour-bubble"
                style={{
                  "--tour-top": `${attentionRecordsTourTarget.centerY}px`,
                }}
              >
                你可以在这里查看所有关于TA的特别留意记录哦！
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
