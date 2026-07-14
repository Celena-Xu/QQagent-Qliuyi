import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  getSummaryBlockCategory,
  getSummaryBlockQCategory,
  isSummaryBlockQImportant,
} from "../engine/summaryEngine";
import {
  FEEDBACK_OPTIONS,
  feedbackValueOf,
  preferenceExplanationText,
} from "../engine/summaryFeedbackOptions";
import SummaryFeedbackMenu from "./SummaryFeedbackMenu";
import SummaryNicknameText from "./SummaryNicknameText";
import SummaryReminderButton from "./SummaryReminderButton";
import TwoLineExpandableSummary from "./TwoLineExpandableSummary";
import { getGroupMemberCount } from "../data/groupMemberCounts";
import {
  SUMMARY_LIST_TOUR_ID,
  hasTourBeenSeen,
  markTourSeen,
} from "./tourSeenState";

const SUMMARY_ICON_VIEW_ARROW = "/figma-assets/q-liuyi/summary/view-arrow.svg";
const TOPIC_UNIMPORTANT_FEEDBACK_OPTION = FEEDBACK_OPTIONS.negative.find(
  (option) => option.reason === "topic-unimportant",
);
const SUMMARY_LIST_TOUR_BUBBLE_WIDTH = 262;
const SUMMARY_LIST_TOUR_DEFAULT_TARGET = {
  centerX: 214,
  height: 26,
  left: 146,
  top: 414,
  width: 168,
};

const CHIP_STYLES = {
  special: {
    label: "特别留意",
    color: "#af52de",
    tint: "rgba(175, 82, 222, 0.1)",
  },
  mention: {
    label: "提到我",
    color: "#ff3b30",
    tint: "rgba(255, 59, 48, 0.08)",
  },
  topic: {
    label: "新话题",
    color: "#ff9500",
    tint: "rgba(255, 149, 0, 0.08)",
  },
  activity: {
    label: "活动安排",
    color: "#007aff",
    tint: "rgba(0, 122, 255, 0.08)",
  },
  schedule: {
    label: "约局",
    color: "#007aff",
    tint: "rgba(0, 122, 255, 0.08)",
  },
  vote: {
    label: "投票",
    color: "#5856d6",
    tint: "rgba(88, 86, 214, 0.08)",
  },
  file: {
    label: "文件",
    color: "#007aff",
    tint: "rgba(0, 122, 255, 0.08)",
  },
  action: {
    label: "行动",
    color: "#007aff",
    tint: "rgba(0, 122, 255, 0.08)",
  },
  other: {
    label: "其他内容",
    color: "#8e8e93",
    tint: "rgba(142, 142, 147, 0.1)",
  },
};

const MEETUP_ACTIVITY_PATTERN =
  /约局|开黑|五排|王者|瓦罗兰特|Valorant|LOL|大乱斗|CS|打瓦|组队开|继续.*局|老时间/;
const ARRANGED_ACTIVITY_PATTERN =
  /活动安排|面试|mock|行程|出发|集合|地点投票|分组|自由行|住宿|订房|预演|安排|确认|分工|投递|offer|一面|二面|三面/;
const SUMMARY_DISMISS_ANIMATION_MS = 280;

function timelineValue(time, fallbackOrder = 0) {
  const text = String(time ?? "").trim();
  const [datePart] = text.split(/\s+/);
  const timePart = text.split(/\s+/).pop() ?? "00:00";
  const [hour = 0, minute = 0] = timePart.split(":").map(Number);
  const dateMatch = /^(\d{1,2})-(\d{1,2})$/.exec(datePart);

  if (!dateMatch) return fallbackOrder * 1440 + hour * 60 + minute;

  const [, month, day] = dateMatch.map(Number);
  return (month * 31 + day) * 1440 + hour * 60 + minute;
}

function msgCountForBlock(block) {
  const [start = 0, end = start] = block.messageRange ?? [];
  return Math.max(1, end - start + 1);
}

function categoryCountsForBlocks(blocks) {
  return blocks.reduce(
    (counts, block) => {
      const category = getSummaryBlockQCategory(block);
      if (!category) return counts;
      if (category === "mention") counts.mention += 1;
      else if (category === "activity") counts.activity += 1;
      else counts.topic += 1;
      if (block.specialAttention) counts.special += 1;
      return counts;
    },
    { mention: 0, topic: 0, activity: 0, special: 0 },
  );
}

function blockSearchText(block) {
  return [
    block.title,
    block.headline,
    block.summary,
    block.brief,
    block.fullSummary,
    block.groupName,
    ...(block.triggers ?? []).map((trigger) => trigger.label),
  ]
    .filter(Boolean)
    .join(" ");
}

function isMeetupActivityBlock(block) {
  if (block.groupId === "group-game") return true;

  const text = blockSearchText(block);
  return MEETUP_ACTIVITY_PATTERN.test(text) && !ARRANGED_ACTIVITY_PATTERN.test(text);
}

function activityChipForBlock(block) {
  return isMeetupActivityBlock(block) ? CHIP_STYLES.schedule : CHIP_STYLES.activity;
}

function activityLabelForBlocks(blocks) {
  const activityBlocks = blocks.filter((block) => getSummaryBlockQCategory(block) === "activity");
  if (activityBlocks.length === 0) return "约局";
  return activityBlocks.some((block) => !isMeetupActivityBlock(block)) ? "活动安排" : "约局";
}

function triggerChipForBlock(block, category) {
  if (block.triggerType === "schedule" && category !== "activity") {
    return activityChipForBlock(block);
  }
  if (block.triggerType === "vote") return CHIP_STYLES.vote;
  if (block.triggerType === "file-upload" || block.triggerType === "link") return CHIP_STYLES.file;
  if (block.triggerType === "ddl-mention" || block.triggerType === "id-collection") {
    return CHIP_STYLES.action;
  }
  return null;
}

function chipsForBlock(block) {
  if (!isSummaryBlockQImportant(block)) return [CHIP_STYLES.other];

  const category = getSummaryBlockCategory(block);
  const chips = block.specialAttention ? [CHIP_STYLES.special] : [];
  if (category === "mention") return [...chips, CHIP_STYLES.mention].slice(0, 2);

  const triggerChip = triggerChipForBlock(block, category);
  if (block.specialAttention && triggerChip) {
    return [...chips, triggerChip].slice(0, 2);
  }

  chips.push(category === "activity" ? activityChipForBlock(block) : CHIP_STYLES.topic);
  if (triggerChip) chips.push(triggerChip);

  return chips.slice(0, 2);
}

function displayClock(time) {
  const text = String(time ?? "");
  return text.split(/\s+/).pop() || text;
}

function dateKeyForBlock(block) {
  const text = String(block.timeEnd ?? block.timeStart ?? "");
  const match = /^(\d{1,2})-(\d{1,2})/.exec(text);
  return match ? `${match[1].padStart(2, "0")}-${match[2].padStart(2, "0")}` : "today";
}

function dateLabelForKey(key, index) {
  if (key === "today" || index === 0) return "今天";
  if (index === 1) return "昨天";
  const [month, day] = key.split("-");
  return `${Number(month)}月${Number(day)}日`;
}

function groupBlocksByDate(blocks) {
  const grouped = new Map();
  for (const block of blocks) {
    const key = dateKeyForBlock(block);
    const group = grouped.get(key) ?? [];
    group.push(block);
    grouped.set(key, group);
  }

  const keys = [...grouped.keys()].sort((a, b) => {
    if (a === "today" && b !== "today") return -1;
    if (b === "today" && a !== "today") return 1;
    return Number(b.replace("-", "")) - Number(a.replace("-", ""));
  });

  return keys.map((key, index) => ({
    key,
    label: dateLabelForKey(key, index),
    blocks: grouped.get(key),
  }));
}

function splitSummarySpeaker(text) {
  const value = String(text ?? "").trim();
  const match = /^([^：:]{1,8})([：:])(.+)$/.exec(value);
  if (!match) return { speaker: "", rest: value };
  return { speaker: `${match[1]}${match[2]}`, rest: match[3].trim() };
}

function resetFrameScrollLeft() {
  const viewport = document.querySelector(".qq-inner-viewport");
  if (viewport) {
    viewport.scrollLeft = 0;
  }
}

function containerScaleY(container) {
  const rect = container?.getBoundingClientRect();
  if (!rect || !container?.clientHeight) return 1;

  return rect.height / container.clientHeight || 1;
}

function scrollTargetInContainer(container, target, behavior = "smooth") {
  if (!container || !target) return;

  const containerRect = container.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  const scaleY = containerScaleY(container);
  const targetTop = (targetRect.top - containerRect.top) / scaleY + container.scrollTop;
  const targetHeight = targetRect.height / scaleY;
  container.scrollTo({
    behavior,
    top: Math.max(0, targetTop - (container.clientHeight - targetHeight) / 2),
  });
  resetFrameScrollLeft();
}

function SummaryTextParts({ groupId, text }) {
  const summaryParts = splitSummarySpeaker(text);

  return (
    <>
      {summaryParts.speaker && (
        <span className="single-unread-speaker">
          <SummaryNicknameText groupId={groupId} text={summaryParts.speaker} />
        </span>
      )}
      <span>
        <SummaryNicknameText groupId={groupId} text={summaryParts.rest} />
      </span>
    </>
  );
}

function ExpandableSummaryText({ collapsedText, fullText, groupId }) {
  const bodyRef = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [expandable, setExpandable] = useState(false);
  const hiddenText = fullText !== collapsedText;
  const displayText = expanded ? fullText : collapsedText;

  useLayoutEffect(() => {
    if (hiddenText) {
      setExpandable(true);
      return;
    }

    if (expanded) return;

    const body = bodyRef.current;
    if (!body) return;
    setExpandable(body.scrollHeight > body.clientHeight + 1);
  }, [collapsedText, expanded, hiddenText]);

  if (!expanded && expandable) {
    return (
      <TwoLineExpandableSummary
        buttonLabel="点击展开"
        className="single-unread-card-summary has-expand-control"
        onToggle={(event) => {
          event.stopPropagation();
          setExpanded(true);
        }}
        renderText={(value) => (
          <SummaryTextParts groupId={groupId} text={value} />
        )}
        text={displayText}
      />
    );
  }

  return (
    <div
      className={`single-unread-card-summary ${expanded ? "is-expanded" : ""} ${
        expandable ? "has-expand-control" : ""
      }`}
      ref={bodyRef}
    >
      <SummaryTextParts groupId={groupId} text={displayText} />
      {expandable && (
        <button
          className="summary-expand-button"
          onClick={(event) => {
            event.stopPropagation();
            setExpanded((current) => !current);
          }}
          type="button"
        >
          {expanded ? "收起" : "点击展开"}
        </button>
      )}
    </div>
  );
}

export default function GroupSummaryTimeline({
  demoMode = false,
  summaryBlocks = [],
  groupId,
  focusBlockId,
  onNavigate,
  onSummaryFeedback,
  remindersByBlockId = {},
  onScheduleReminder,
  onCancelReminder,
}) {
  const scrollRef = useRef(null);
  const focusRef = useRef(null);
  const screenRef = useRef(null);
  const firstActionPairRef = useRef(null);
  const dismissTimersRef = useRef(new Map());
  const [dismissingBlockIds, setDismissingBlockIds] = useState(() => new Set());
  const [filterMode, setFilterMode] = useState("all");
  const [tourVisible, setTourVisible] = useState(
    () => !demoMode && !hasTourBeenSeen(SUMMARY_LIST_TOUR_ID),
  );
  const [tourTarget, setTourTarget] = useState(SUMMARY_LIST_TOUR_DEFAULT_TARGET);

  useEffect(() => {
    return () => {
      for (const timer of dismissTimersRef.current.values()) {
        window.clearTimeout(timer);
      }
      dismissTimersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    if (focusBlockId && focusRef.current) {
      scrollTargetInContainer(scrollRef.current, focusRef.current);
      return;
    }

    scrollRef.current?.scrollTo({ top: 0, behavior: "auto" });
    resetFrameScrollLeft();
  }, [filterMode, focusBlockId, groupId]);

  useEffect(() => {
    if (demoMode && tourVisible) {
      setTourVisible(false);
    }
  }, [demoMode, tourVisible]);

  const activeGroupId =
    groupId ??
    summaryBlocks.find((block) => block.id === focusBlockId)?.groupId ??
    "group-intern";
  const blocks = summaryBlocks
    .filter((block) => {
      const feedbackValue = feedbackValueOf(block.feedback);
      return (
        block.groupId === activeGroupId &&
        feedbackValue !== "dismissed" &&
        feedbackValue !== "negative" &&
        block.feedback?.reason !== "expired"
      );
    })
    .sort((a, b) =>
      timelineValue(b.timeEnd, b.order ?? 0) - timelineValue(a.timeEnd, a.order ?? 0)
  );
  const categoryCounts = categoryCountsForBlocks(blocks);
  const activityLabel = activityLabelForBlocks(blocks);
  const mentionBlocks = blocks.filter((block) => getSummaryBlockQCategory(block) === "mention");
  const visibleBlocks = filterMode === "mention" ? mentionBlocks : blocks;
  const groupedBlocks = groupBlocksByDate(visibleBlocks);
  const firstVisibleBlockId = visibleBlocks[0]?.id;
  const totalMessageCount = blocks.reduce((sum, block) => sum + msgCountForBlock(block), 0);
  const memberCount = getGroupMemberCount(activeGroupId) || 142;
  const groupName = blocks[0]?.groupName ?? "消息时间线";
  const shouldShowTour = !demoMode && tourVisible && Boolean(firstVisibleBlockId);
  const tourBubbleLeft = Math.max(
    16,
    Math.min(
      366 - SUMMARY_LIST_TOUR_BUBBLE_WIDTH - 16,
      tourTarget.centerX - SUMMARY_LIST_TOUR_BUBBLE_WIDTH / 2,
    ),
  );

  useLayoutEffect(() => {
    if (!shouldShowTour || !screenRef.current || !firstActionPairRef.current) return;

    const screenRect = screenRef.current.getBoundingClientRect();
    const scaleX = screenRect.width / screenRef.current.offsetWidth || 1;
    const scaleY = screenRect.height / screenRef.current.offsetHeight || 1;
    const targetRect = firstActionPairRef.current.getBoundingClientRect();

    setTourTarget({
      centerX: (targetRect.left - screenRect.left + targetRect.width / 2) / scaleX,
      height: targetRect.height / scaleY,
      left: (targetRect.left - screenRect.left) / scaleX,
      top: (targetRect.top - screenRect.top) / scaleY,
      width: targetRect.width / scaleX,
    });
  }, [filterMode, firstVisibleBlockId, shouldShowTour]);

  function dismissTour() {
    markTourSeen(SUMMARY_LIST_TOUR_ID);
    setTourVisible(false);
  }

  function openBlock(block) {
    const route = block.groupId ?? activeGroupId;
    const messagePrefix =
      route === "group-hobby"
        ? "hobby"
        : route === "group-game"
          ? "night-game"
          : route === "group-contest"
            ? "contest"
            : route === "group-close"
              ? "dorm"
          : "game-intern";
    onNavigate?.(route, {
      scrollToMessageId: `${messagePrefix}-${block.messageRange[0]}`,
      activeBlockId: block.id,
    });
  }

  function handleBlockKeyDown(event, block) {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    openBlock(block);
  }

  function dismissBlockAsUnimportant(event, block) {
    event.stopPropagation();
    if (dismissingBlockIds.has(block.id) || !TOPIC_UNIMPORTANT_FEEDBACK_OPTION) return;
    dismissBlock(block, {
      value: "negative",
      reason: TOPIC_UNIMPORTANT_FEEDBACK_OPTION.reason,
      scope: TOPIC_UNIMPORTANT_FEEDBACK_OPTION.scope,
      createdAt: Date.now(),
    });
  }

  function dismissBlock(block, feedback) {
    const shouldDismiss = feedback?.value === "negative" || feedback?.value === "dismissed";

    if (!shouldDismiss) {
      onSummaryFeedback?.(block.id, feedback);
      return;
    }

    if (dismissingBlockIds.has(block.id)) return;

    setDismissingBlockIds((current) => new Set(current).add(block.id));
    const timer = window.setTimeout(() => {
      dismissTimersRef.current.delete(block.id);
      onSummaryFeedback?.(block.id, feedback);
      setDismissingBlockIds((current) => {
        const next = new Set(current);
        next.delete(block.id);
        return next;
      });
    }, SUMMARY_DISMISS_ANIMATION_MS);
    dismissTimersRef.current.set(block.id, timer);
  }

  return (
    <div
      className="game-intern-root"
      data-name="单群聊-未读消息块列表"
    >
      <div className="game-intern-phone">
        <div className="game-intern-screen single-unread-screen" ref={screenRef}>
          <header className="single-unread-header">
            <span className="single-unread-header-button" aria-hidden="true">
              <img alt="" src="/figma-assets/q-liuyi/back.svg" />
            </span>
            <div className="single-unread-title-block">
              <div className={`single-unread-title ${groupName.length > 10 ? "is-long" : ""}`}>
                {groupName}
              </div>
              <div className="single-unread-subtitle">共 {memberCount} 人</div>
            </div>
            <span className="single-unread-header-button single-unread-more" aria-hidden="true">
              <img alt="" src="/figma-assets/q-liuyi/more.svg" />
            </span>
          </header>

          <main className="single-unread-scroll" ref={scrollRef}>
            <section className="single-unread-summary-card">
              <div className="single-unread-summary-icon">
                <img alt="" src="/figma-assets/q-liuyi/spark.svg" />
              </div>
              <div className="single-unread-summary-copy">
                <div className="single-unread-summary-title">
                  为你总结了 {totalMessageCount} 条未读消息
                </div>
                <div className="single-unread-summary-meta">
                  重要项：{" "}
                  <strong className="is-mention">{categoryCounts.mention} 条提到你</strong>{" "}
                  <strong className="is-topic">{categoryCounts.topic} 个新话题</strong>{" "}
                  {categoryCounts.special > 0 && (
                    <>
                      <strong className="is-special">
                        {categoryCounts.special}条特别留意
                      </strong>{" "}
                    </>
                  )}
                  {categoryCounts.activity > 0 && (
                    <strong className="is-activity">
                      {categoryCounts.activity} 场{activityLabel}
                    </strong>
                  )}
                </div>
              </div>
            </section>

            <div className="single-unread-tabs" aria-label="未读消息块筛选">
              <button
                aria-selected={filterMode === "all"}
                className={`single-unread-tab ${filterMode === "all" ? "is-active" : ""}`}
                onClick={() => setFilterMode("all")}
                role="tab"
                type="button"
              >
                全部内容
              </button>
              <button
                aria-selected={filterMode === "mention"}
                className={`single-unread-tab ${
                  filterMode === "mention" ? "is-active" : ""
                }`}
                onClick={() => setFilterMode("mention")}
                role="tab"
                type="button"
              >
                仅看重要
              </button>
            </div>

            <div className="single-unread-list">
              {visibleBlocks.length > 0 ? (
                <>
                  <div className="single-unread-rail" />
                  {groupedBlocks.map((group) => (
                    <section className="single-unread-date-group" key={group.key}>
                      <div className="single-unread-date-row">
                        <span className="single-unread-date-dot" />
                        <span className="single-unread-date-pill">{group.label}</span>
                      </div>
                      <div className="single-unread-blocks">
                        {group.blocks.map((block) => {
                          const isFocused = block.id === focusBlockId;
                          const isImportant = isSummaryBlockQImportant(block);
                          const isDismissing = dismissingBlockIds.has(block.id);
                          const chips = chipsForBlock(block);
                          const color = chips[0]?.color ?? CHIP_STYLES.other.color;
                          const headline = block.headline ?? block.title;
                          const fullSummary =
                            block.fullSummary ?? block.summary ?? block.brief;
                          const collapsedSummary = fullSummary ?? block.brief ?? block.summary;
                          const msgCount = msgCountForBlock(block);
                          const preferenceText = preferenceExplanationText(block);

                          return (
                            <article
                              className={`single-unread-block ${isFocused ? "is-focused" : ""} ${
                                isImportant ? "" : "is-muted"
                              } ${
                                isDismissing ? "is-dismissing" : ""
                              }`}
                              id={`timeline-card-${block.id}`}
                              key={block.id}
                              onClick={() => {
                                if (!isDismissing) openBlock(block);
                              }}
                              onKeyDown={(event) => handleBlockKeyDown(event, block)}
                              ref={isFocused ? focusRef : null}
                              role="button"
                              style={{ "--block-color": color }}
                              tabIndex={0}
                            >
                              <span className="single-unread-block-node" />
                              <div className={`single-unread-card ${preferenceText ? "has-preference-explanation" : ""}`}>
                                <div
                                  className="single-unread-card-glow"
                                  style={{ "--block-color": color }}
                                />
                                <button
                                  aria-label="不再显示这条总结"
                                  className="group-summary-card-dismiss"
                                  onClick={(event) => dismissBlockAsUnimportant(event, block)}
                                  type="button"
                                >
                                  ×
                                </button>
                                <div className="single-unread-card-topline">
                                  <div className="single-unread-chips">
                                    {chips.map((chip) => (
                                      <span
                                        className="single-unread-chip"
                                        key={`${block.id}-${chip.label}`}
                                        style={{
                                          "--chip-color": chip.color,
                                          "--chip-tint": chip.tint,
                                        }}
                                      >
                                        <span className="single-unread-chip-dot" />
                                        {chip.label}
                                      </span>
                                    ))}
                                  </div>
                                  <div className="single-unread-topline-meta">
                                    <div className="single-unread-related">
                                      <span className="single-unread-related-icon" />
                                      {msgCount} 条相关
                                    </div>
                                    <span className="single-unread-time">{displayClock(block.timeEnd)}</span>
                                  </div>
                                </div>
                                <div className="single-unread-card-title">
                                  <SummaryNicknameText groupId={block.groupId} text={headline} />
                                </div>
                                <ExpandableSummaryText
                                  collapsedText={collapsedSummary}
                                  fullText={fullSummary}
                                  groupId={block.groupId}
                                />
                                {preferenceText && (
                                  <div className="summary-preference-explanation">
                                    {preferenceText}
                                  </div>
                                )}
                                <div
                                  className={`single-unread-card-footer ${
                                    shouldShowTour && block.id === firstVisibleBlockId
                                      ? "has-tour-target"
                                      : ""
                                  }`}
                                >
                                  <div className="single-unread-feedback-actions" onClick={(event) => event.stopPropagation()}>
                                    <SummaryFeedbackMenu
                                      block={block}
                                      feedback={block.feedback}
                                      onFeedback={(feedback) => dismissBlock(block, feedback)}
                                    />
                                  </div>
                                  <div className="single-unread-actions" onClick={(event) => event.stopPropagation()}>
                                    <div
                                      className={`single-unread-action-pair ${
                                        shouldShowTour && block.id === firstVisibleBlockId
                                          ? "is-tour-target"
                                          : ""
                                      }`}
                                      ref={block.id === firstVisibleBlockId ? firstActionPairRef : null}
                                    >
                                      <SummaryReminderButton
                                        block={block}
                                        reminder={remindersByBlockId[block.id]}
                                        onCancelReminder={onCancelReminder}
                                        onScheduleReminder={onScheduleReminder}
                                      />
                                      <button
                                        className="single-unread-view-button"
                                        onClick={(event) => {
                                          event.stopPropagation();
                                          if (isDismissing) return;
                                          openBlock(block);
                                        }}
                                        type="button"
                                      >
                                        定位原文
                                        <img alt="" aria-hidden="true" src={SUMMARY_ICON_VIEW_ARROW} />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </section>
                  ))}
                </>
              ) : (
                <div className="single-unread-filter-empty">
                  <strong>当前没有红色重要项</strong>
                  <span>提到你、需要你处理的消息会出现在这里。</span>
                </div>
              )}
              <div className="single-unread-end">
                <span className="single-unread-end-dot" />
                <span>
                  以上是{filterMode === "mention" ? "重要" : "全部未读消息"}简报
                </span>
              </div>
            </div>
          </main>

          {shouldShowTour && (
            <>
              <button
                aria-label="关闭 summary block 列表引导"
                className="single-unread-tour-mask"
                onClick={dismissTour}
                type="button"
              />
              <span
                aria-hidden="true"
                className="single-unread-tour-target"
                style={{
                  "--target-height": `${tourTarget.height}px`,
                  "--target-left": `${tourTarget.left}px`,
                  "--target-top": `${tourTarget.top}px`,
                  "--target-width": `${tourTarget.width}px`,
                }}
              />
              <div
                className="single-unread-tour-bubble"
                style={{
                  "--tour-arrow-left": `${tourTarget.centerX - tourBubbleLeft}px`,
                  "--tour-left": `${tourBubbleLeft}px`,
                  "--tour-top": `${tourTarget.top - 8}px`,
                }}
              >
                点击“定位原文”可直接定位到原消息，你也可以点击“稍后提醒”让我之后提醒你查看消息哦！
              </div>
            </>
          )}

        </div>
      </div>
    </div>
  );
}
