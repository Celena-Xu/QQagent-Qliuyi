import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { isQLiuyiActive, scanModeLabel } from "../engine/qLiuyiSettings";
import {
  BRIEFING_TAG_PRIORITY,
  getBlockBriefingTagId,
} from "../engine/summaryEngine";
import {
  RADAR_BRIEF_TOUR_ID,
  hasTourBeenSeen,
  markTourSeen,
} from "./tourSeenState";

const SUMMARY_CATEGORIES = [
  {
    id: "mention",
    label: "提到你",
    unit: "条",
    color: "#ff655d",
  },
  {
    id: "topic",
    label: "新话题",
    unit: "个",
    color: "#ff9500",
  },
  {
    id: "activity",
    label: "约局",
    statLabel: "约局/活动",
    unit: "场",
    color: "#007aff",
  },
];

const SPECIAL_ATTENTION_CATEGORY = {
  id: "special",
  label: "特别留意",
  unit: "个",
  color: "#af52de",
};

const REVIEW_MODE_OPTIONS = [
  { id: "group", label: "按群聊回顾" },
  { id: "private", label: "按私聊回顾" },
  { id: "all", label: "全部会话" },
];

const SOURCE_LINE_TYPE_DEFINITIONS = {
  special: {
    color: SPECIAL_ATTENTION_CATEGORY.color,
    id: "special",
    label: "特别留意",
    tint: "rgba(175, 82, 222, 0.1)",
    unit: "个",
  },
  mention: {
    color: "#ff3b30",
    id: "mention",
    label: "提到你",
    tint: "rgba(255, 59, 48, 0.08)",
    unit: "条",
  },
  activity: {
    color: "#007aff",
    id: "activity",
    label: "约局",
    tint: "rgba(0, 122, 255, 0.08)",
    unit: "场",
  },
  topic: {
    color: "#ff9500",
    id: "topic",
    label: "新话题",
    tint: "rgba(255, 149, 0, 0.08)",
    unit: "个",
  },
};

const SOURCE_LINE_TYPES = BRIEFING_TAG_PRIORITY
  .map((id) => SOURCE_LINE_TYPE_DEFINITIONS[id])
  .filter(Boolean);

const MEETUP_ACTIVITY_PATTERN =
  /约局|开黑|五排|王者|瓦罗兰特|Valorant|LOL|大乱斗|CS|打瓦|KTV|唱歌|网吧|组队开|继续.*局|老时间/;
const ARRANGED_ACTIVITY_PATTERN =
  /活动安排|宣讲会|研讨会|面试|mock|行程|出发|集合|地点投票|分组|自由行|住宿|订房|预演|安排|确认|分工|投递|offer|一面|二面|三面/;

const SOURCE_SUMMARY_OVERRIDES = {
  "group-close__05-26-2105-2136-bbq-photos-aa": "小果通知明天8:00-12:00停水",
  "group-close__05-26-2140-2233-drama-watch": "小果图书馆偶遇帅哥...",
  "group-close__05-26-2235-2300-skincare-next-plans": "高数难度吐槽",
  "group-close__05-26-2305-2335-late-goodnight": "泡泡提议周六晚上KTV约局",
  "group-contest__05-26-deadline-guide-burst": "大赛官助通知初赛延期至5月28日",
  "group-contest__05-26-format-fonts-and-faq": "参赛动机分享、Agent作品思路讨论",
  "group-contest__05-26-size-compress-and-resubmit": "明晚8点腾讯会议讨论Agent选题",
  "group-game__05-26-1706-mentioned-valorant": "小北两次@我瓦罗兰特开黑",
  "group-game__05-26-1835-net-cafe": "泡面发起周六网鱼网吧连座",
  "group-game__05-26-1808-honor-hero": "王者荣耀新英雄镜影上线",
  "group-game__05-26-1935-valorant-update": "Kai提到瓦罗兰特下周二更新",
  "group-game__05-26-2042-pubg-mk14": "PUBG更新增强版MK14",
  "group-hobby__05-26-0800-0835-gear-insurance": "栗子提醒天目山补A 16元",
  "group-hobby__05-26-0900-1010-training-transport": "新手登山技巧和护膝鞋带提醒",
  "group-hobby__05-26-1200-1430-sunscreen-photo-food": "6月14日浙江清凉峰约局",
  "group-intern__05-26-evening-tests-and-files": "腾讯IEG游戏产品策划补录JD",
  "group-intern__05-26-midday-jd-sheet": "披萨饼复盘字节策划offer...",
  "group-intern__05-26-xiaoyugan-feedback": "等等等复盘莉莉丝TA面经",
  "group-intern__05-26-prep-and-written-tests": "披萨饼提醒今晚7点天美宣讲会",
};

const SOURCE_PERSON_NAMES = [
  "今天吃什么",
  "背包客老张",
  "上单别送",
  "大赛官助",
  "三十块",
  "小鱼干",
  "披萨饼",
  "等等等",
  "F.I.L.O",
  "M1st",
  "Kai",
  "小陈",
  "小周",
  "小果",
  "小糖",
  "泡泡",
  "豆豆",
  "米米",
  "栗子",
  "老张",
  "小北",
  "泡面",
  "刀妹",
  "山风",
  "阿鲸",
].sort((a, b) => b.length - a.length);
const SOURCE_PERSON_NAME_SET = new Set(SOURCE_PERSON_NAMES);
const SOURCE_PERSON_NAME_PATTERN = new RegExp(
  `(${SOURCE_PERSON_NAMES.map(escapeRegExp).join("|")})`,
  "g",
);

const GROUP_UNREADS = {
  "group-contest": 287,
  "group-intern": 272,
  "group-close": 185,
  "group-hobby": 201,
  "group-game": 475,
};

const HOME_GROUP_ORDER = [
  "group-contest",
  "group-intern",
  "group-close",
  "group-hobby",
  "group-game",
];

const HOME_GROUP_ORDER_INDEX = new Map(
  HOME_GROUP_ORDER.map((groupId, index) => [groupId, index]),
);

const AVATAR_COLORS = {
  "group-intern": "linear-gradient(135deg, #0a84ff 0%, #5ac8fa 100%)",
  "group-hobby": "linear-gradient(135deg, #16c784 0%, #8ee6c3 100%)",
  "group-game": "linear-gradient(135deg, #af52de 0%, #ff6a4e 100%)",
  "group-contest": "linear-gradient(135deg, #0a84ff 0%, #5ac8fa 100%)",
  "group-close": "linear-gradient(135deg, #ff6a4e 0%, #ff9500 100%)",
};

const AVATAR_IMAGES = {
  "group-contest": "/figma-assets/5d8135c4897ff26cf1366325582f7dfc2df3d7de.png",
  "2026PCG AI产品大赛": "/figma-assets/5d8135c4897ff26cf1366325582f7dfc2df3d7de.png",
  "group-intern": "/figma-assets/542c144c49cb8b2f7b3bd1fc81a7fdbffcb2dae6.png",
  "FDU游戏实习/交流群": "/figma-assets/542c144c49cb8b2f7b3bd1fc81a7fdbffcb2dae6.png",
  "group-close": "/figma-assets/d82016c610f7e6398cb7be655f6a965de2212d3e.png",
  "602仙女聚集地": "/figma-assets/d82016c610f7e6398cb7be655f6a965de2212d3e.png",
  "group-hobby": "/figma-assets/ba9a49f3f254a21e4ddfc95412f3eb570946c1f4.png",
  "登山同好社": "/figma-assets/ba9a49f3f254a21e4ddfc95412f3eb570946c1f4.png",
  "group-game": "/figma-assets/a6ba91d9e1ca3c49f4c450662cd3bb64eb4c633b.png",
  "今晚开黑": "/figma-assets/a6ba91d9e1ca3c49f4c450662cd3bb64eb4c633b.png",
};

const RADAR_TOUR_BUBBLE_WIDTHS = {
  source: 240,
  settings: 184,
};

const RADAR_TOUR_DEFAULT_TARGETS = {
  settings: {
    centerY: 70,
    height: 36,
    left: 314,
    top: 52,
    width: 36,
  },
  source: {
    centerY: 421,
    height: 32,
    left: 314,
    top: 405,
    width: 32,
  },
};

const AVATAR_CHARS = {
  "group-intern": "实",
  "group-hobby": "山",
  "group-game": "黑",
  "group-contest": "赛",
  "group-close": "602",
};

export function getAvatarInfo(source, groupId) {
  const key = groupId || source;
  return {
    color: AVATAR_COLORS[key] ?? "linear-gradient(135deg, #8a94a6 0%, #c7cfda 100%)",
    char: AVATAR_CHARS[key] ?? source?.charAt(0) ?? "?",
    image: AVATAR_IMAGES[key] ?? AVATAR_IMAGES[source],
  };
}

function formatUnread(count = 0) {
  return count > 99 ? "99+" : String(count);
}

function timelineValue(time) {
  const text = String(time ?? "").trim();
  const [datePart] = text.split(/\s+/);
  const timePart = text.split(/\s+/).pop() ?? "00:00";
  const [hour = 0, minute = 0] = timePart.split(":").map(Number);
  const dateMatch = /^(\d{1,2})-(\d{1,2})$/.exec(datePart);

  if (!dateMatch) return hour * 60 + minute;

  const [, month, day] = dateMatch.map(Number);
  return (month * 31 + day) * 1440 + hour * 60 + minute;
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function cleanSourceSummary(text) {
  return String(text ?? "")
    .replace(/\s+/g, " ")
    .replace(/[“”"]/g, "")
    .trim();
}

function sourceTextLength(text) {
  return Array.from(String(text ?? "")).length;
}

function normalizeConciseSourceText(text) {
  return cleanSourceSummary(text)
    .replace(/@(?:所有人|全体成员|全体)/g, "")
    .replace(/截止延至/g, "截止延期至")
    .replace(/暑期补录JD/g, "补录JD")
    .replace(/[。；;，,]\s*$/g, "")
    .trim();
}

function firstSourceClause(text) {
  return normalizeConciseSourceText(text).split(/[。；;]/)[0]?.trim() ?? "";
}

function triggerLabelForSourceLine(block, typeId) {
  const triggerMatchers = {
    activity: /^(schedule|signup|vote|link)$/,
    mention: /^(at-me|ddl-mention|id-collection)$/,
    special: /^(link|ddl-mention|faq|at-me)$/,
    topic: /^(faq|batch|link|file-upload)$/,
  };
  const matcher = triggerMatchers[typeId] ?? triggerMatchers.topic;
  return block.triggers?.find((trigger) => matcher.test(trigger.type))?.label;
}

function chooseConciseSourceText(candidates, maxLength = 24) {
  const values = candidates.map(normalizeConciseSourceText).filter(Boolean);
  const fitting = values.find((value) => sourceTextLength(value) <= maxLength);
  if (fitting) return fitting;

  return values.sort((a, b) => sourceTextLength(a) - sourceTextLength(b))[0] ?? "";
}

export function sourceSummaryForBlock(block, typeId) {
  if (SOURCE_SUMMARY_OVERRIDES[block.id]) return SOURCE_SUMMARY_OVERRIDES[block.id];

  const searchText = sourceBlockSearchText(block);
  if (typeId === "special" && /腾讯IEG/.test(searchText) && /(?:补录|JD)/i.test(searchText)) {
    return "腾讯IEG游戏产品策划补录JD";
  }

  const triggerLabel = triggerLabelForSourceLine(block, typeId);
  const firstClause = firstSourceClause(block.summary ?? block.brief);

  if (typeId === "special") {
    return chooseConciseSourceText(
      [block.specialAttention?.topic, triggerLabel, block.title, firstClause],
      22,
    );
  }

  if (typeId === "topic") {
    return chooseConciseSourceText([block.title, triggerLabel, firstClause], 22);
  }

  return chooseConciseSourceText([triggerLabel, firstClause, block.title, block.headline], 24);
}

function renderSourceSummaryText(line) {
  const value = String(line.summary ?? "");
  if (!value) return null;

  if (line.id === "special" && value.includes("产品策划")) {
    const [before, ...rest] = value.split("产品策划");
    return (
      <>
        {before}
        <span className="q-radar-source-name-highlight">产品策划</span>
        {rest.join("产品策划")}
      </>
    );
  }

  const parts = value.split(SOURCE_PERSON_NAME_PATTERN).filter(Boolean);
  if (parts.length <= 1) return value;

  return parts.map((part, index) =>
    SOURCE_PERSON_NAME_SET.has(part) ? (
      <span className="q-radar-source-name-highlight" key={`${part}-${index}`}>
        {part}
      </span>
    ) : (
      <span key={`${part}-${index}`}>{part}</span>
    ),
  );
}

function sourceBlockSearchText(block) {
  return [
    block.title,
    block.headline,
    block.summary,
    block.brief,
    block.groupName,
    ...(block.triggers ?? []).map((trigger) => trigger.label),
  ]
    .filter(Boolean)
    .join(" ");
}

function isMeetupSourceActivity(block) {
  if (block.groupId === "group-game") return true;

  const text = sourceBlockSearchText(block);
  return MEETUP_ACTIVITY_PATTERN.test(text) && !ARRANGED_ACTIVITY_PATTERN.test(text);
}

function sourceLineTypeForBlock(type, block) {
  if (type.id !== "activity") return type;
  return {
    ...type,
    label:
      block.id === "group-hobby__05-26-1200-1430-sunscreen-photo-food" ||
      isMeetupSourceActivity(block)
        ? "约局"
        : "活动",
  };
}

function compareSummaryBlocks(a, b) {
  if ((b.score ?? 0) !== (a.score ?? 0)) return (b.score ?? 0) - (a.score ?? 0);
  return timelineValue(b.timeEnd) - timelineValue(a.timeEnd);
}

function selectSourceLineBlock(type, blocks) {
  if (type.id === "activity") {
    const preferredMeetupBlock = blocks.find(
      (block) => block.id === "group-hobby__05-26-1200-1430-sunscreen-photo-food",
    );
    if (preferredMeetupBlock) return preferredMeetupBlock;
  }

  return blocks[0];
}

function buildSourceSummaryLines(blocks = [], readSet = new Set()) {
  const lines = [];

  for (const type of SOURCE_LINE_TYPES) {
    const matchingBlocks = blocks
      .filter((block) => {
        return getBlockBriefingTagId(block) === type.id;
      })
      .sort(compareSummaryBlocks);
    const unreadMatchingBlocks = matchingBlocks.filter((block) => !readSet.has(block.id));
    const block = selectSourceLineBlock(
      type,
      unreadMatchingBlocks.length > 0 ? unreadMatchingBlocks : matchingBlocks,
    );
    if (!block) continue;
    const count =
      unreadMatchingBlocks.length > 0
        ? unreadMatchingBlocks.length
        : matchingBlocks.length;
    if (!count) continue;

    lines.push({
      ...sourceLineTypeForBlock(type, block),
      blockId: block.id,
      blockIds: matchingBlocks.map((matchedBlock) => matchedBlock.id),
      count,
      summary: sourceSummaryForBlock(block, type.id),
    });
  }

  return lines.slice(0, 3);
}

function emptyCounts() {
  return {
    ...Object.fromEntries(SUMMARY_CATEGORIES.map((category) => [category.id, 0])),
    special: 0,
  };
}

function buildConversationItems(summaryBlocks, readBlockIdsByGroup = {}) {
  const itemByGroup = new Map();
  const totals = emptyCounts();

  for (const block of summaryBlocks) {
    const categoryId = getBlockBriefingTagId(block);
    if (!categoryId) continue;

    totals[categoryId] += 1;

    const groupId = block.groupId;
    const current =
      itemByGroup.get(groupId) ??
      {
        blocks: [],
        groupId,
        name: block.groupName,
        topBlock: block,
      };

    current.blocks.push(block);
    if ((block.score ?? 0) > (current.topBlock.score ?? 0)) {
      current.topBlock = block;
    }
    itemByGroup.set(groupId, current);
  }

  const items = [...itemByGroup.values()].map((item) => {
    const sortedBlocks = [...item.blocks].sort((a, b) => {
      if ((b.score ?? 0) !== (a.score ?? 0)) return (b.score ?? 0) - (a.score ?? 0);
      return timelineValue(b.timeEnd) - timelineValue(a.timeEnd);
    });
    const readSet = readBlockIdsByGroup[item.groupId] ?? new Set();
    const complete =
      item.blocks.length > 0 &&
      item.blocks.every((block) => readSet.has(block.id));
    return {
      ...item,
      complete,
      summaryLines: buildSourceSummaryLines(sortedBlocks, readSet),
      unread: GROUP_UNREADS[item.groupId] ?? item.blocks.filter((block) => !block.read).length,
    };
  });

  items.sort((a, b) => {
    if (a.complete !== b.complete) return a.complete ? 1 : -1;
    const orderA = HOME_GROUP_ORDER_INDEX.get(a.groupId) ?? Number.MAX_SAFE_INTEGER;
    const orderB = HOME_GROUP_ORDER_INDEX.get(b.groupId) ?? Number.MAX_SAFE_INTEGER;
    if (orderA !== orderB) return orderA - orderB;
    return timelineValue(b.topBlock.timeEnd) - timelineValue(a.topBlock.timeEnd);
  });

  return { items, totals };
}

export default function RadarBriefScreen({
  demoMode = false,
  readBlockIdsByGroup = {},
  summaryBlocks = [],
  qLiuyiSettings,
  onBack,
  onClearPreferences,
  onNavigate,
  onOpenSettingsMenu,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [reviewMenuOpen, setReviewMenuOpen] = useState(false);
  const [reviewMode, setReviewMode] = useState("group");
  const [tourVisible, setTourVisible] = useState(
    () => !demoMode && !hasTourBeenSeen(RADAR_BRIEF_TOUR_ID),
  );
  const [tourTargets, setTourTargets] = useState(RADAR_TOUR_DEFAULT_TARGETS);
  const screenRef = useRef(null);
  const moreButtonRef = useRef(null);
  const contestOpenButtonRef = useRef(null);
  const qLiuyiActive = isQLiuyiActive(qLiuyiSettings);
  const { items, totals } = useMemo(
    () => buildConversationItems(summaryBlocks, readBlockIdsByGroup),
    [readBlockIdsByGroup, summaryBlocks],
  );
  const reviewModeShowsGroupItems = reviewMode === "group" || reviewMode === "all";
  const sourceCount = reviewModeShowsGroupItems ? items.length : 0;
  const sourceReviewLabel =
    REVIEW_MODE_OPTIONS.find((option) => option.id === reviewMode)?.label ?? "按群聊回顾";
  const visibleItems = qLiuyiActive && reviewModeShowsGroupItems ? items : [];
  const hasContestItem =
    qLiuyiActive &&
    reviewModeShowsGroupItems &&
    items.some((item) => item.groupId === "group-contest");

  useLayoutEffect(() => {
    if (tourVisible) {
      markTourSeen(RADAR_BRIEF_TOUR_ID);
    }
  }, [tourVisible]);

  useEffect(() => {
    if (demoMode && tourVisible) {
      setTourVisible(false);
    }
  }, [demoMode, tourVisible]);

  useLayoutEffect(() => {
    if (demoMode || !tourVisible || !screenRef.current) return;

    const screenRect = screenRef.current.getBoundingClientRect();
    const scaleX = screenRect.width / screenRef.current.offsetWidth || 1;
    const scaleY = screenRect.height / screenRef.current.offsetHeight || 1;
    const measureTarget = (element, fallback) => {
      if (!element) return fallback;

      const rect = element.getBoundingClientRect();
      return {
        centerY: (rect.top - screenRect.top + rect.height / 2) / scaleY,
        height: rect.height / scaleY,
        left: (rect.left - screenRect.left) / scaleX,
        top: (rect.top - screenRect.top) / scaleY,
        width: rect.width / scaleX,
      };
    };

    setTourTargets({
      settings: measureTarget(moreButtonRef.current, RADAR_TOUR_DEFAULT_TARGETS.settings),
      source: measureTarget(contestOpenButtonRef.current, RADAR_TOUR_DEFAULT_TARGETS.source),
    });
  }, [demoMode, hasContestItem, items, qLiuyiActive, tourVisible]);

  function openConversation(item) {
    onNavigate?.(item.groupId, {
      activeBlockId: item.summaryLines.find((line) => line.blockId)?.blockId,
      fromRadarBrief: true,
    });
  }

  function runMenuAction(action) {
    setMenuOpen(false);
    if (action === "clear") {
      onClearPreferences?.();
      return;
    }
    onOpenSettingsMenu?.(action);
  }

  function selectReviewMode(nextMode) {
    setReviewMode(nextMode);
    setReviewMenuOpen(false);
  }

  return (
    <div className="game-intern-root" data-name="Q留意">
      <div className="game-intern-phone">
        <div className="game-intern-screen q-radar-screen" data-name="主页" ref={screenRef}>
          <header className="q-radar-nav">
            <button
              aria-label="从 Q留意返回 QQ 主页"
              className="q-radar-nav-button"
              onClick={onBack}
              type="button"
            >
              <img alt="" src="/figma-assets/q-liuyi/back.svg" />
            </button>
            <div className="q-radar-brand">
              <span className="q-radar-brand-icon">
                <img alt="" src="/figma-assets/q-liuyi/spark.svg" />
              </span>
              <span>Q留意 · 简报</span>
            </div>
            <div className="q-radar-actions">
              <button
                aria-label="打开更多会员权益"
                className="q-radar-nav-button q-radar-member-button"
                onClick={(event) => {
                  event.stopPropagation();
                  setReviewMenuOpen(false);
                  setMenuOpen(false);
                  onNavigate?.("q-liuyi-member-benefits");
                }}
                type="button"
              >
                <img alt="" src="/figma-assets/q-liuyi/member-benefits-crown.svg" />
              </button>
              <div className="q-radar-more-wrap">
                <button
                  aria-expanded={menuOpen}
                  aria-label="打开 Q留意菜单"
                  className="q-radar-nav-button"
                  onClick={(event) => {
                    event.stopPropagation();
                    setReviewMenuOpen(false);
                    setMenuOpen((current) => !current);
                  }}
                  ref={moreButtonRef}
                  type="button"
                >
                  <img alt="" src="/figma-assets/q-liuyi/more.svg" />
                </button>
                {menuOpen && (
                  <div className="q-radar-more-menu">
                    <button onClick={() => runMenuAction("settings")} type="button">
                      Q留意设置
                    </button>
                    <button onClick={() => runMenuAction("clear")} type="button">
                      清空学习记录
                    </button>
                    <button onClick={() => runMenuAction("about")} type="button">
                      关于 Q留意
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          <section className={`q-radar-hero ${qLiuyiActive ? "" : "is-paused"}`}>
            <div className="q-radar-hero-glow q-radar-hero-glow-top" />
            <div className="q-radar-hero-glow q-radar-hero-glow-bottom" />
            {qLiuyiActive ? (
              <>
                <h1>欢迎回来 👋</h1>
                <p className="q-radar-hero-summary">
                  <span className="q-radar-hero-line">
                    截止到<strong>22:41</strong>，你离开了 <strong>6 小时</strong>，我从{" "}
                    <strong>433条</strong>未
                  </span>
                  <span className="q-radar-hero-line">
                    读消息里，帮你捞出了{" "}
                    <strong>{items.length}个值得先看的会话</strong>。
                  </span>
                </p>
                <div className="q-radar-stats" aria-label="Q留意简报统计">
                  {SUMMARY_CATEGORIES.map((category) => (
                    <div className="q-radar-stat" key={category.id}>
                      <span className="q-radar-stat-number">
                        {totals[category.id]}
                        <em>{category.unit}</em>
                      </span>
                      <span>{category.statLabel ?? category.label}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="q-radar-paused-hero">
                <h1>Q留意已暂停</h1>
                <p>
                  不会自动整理未读消息。
                  <br />
                  已保存的稍后留意和学习记录不会删除。
                </p>
                <button onClick={() => runMenuAction("settings")} type="button">
                  进入设置重新开启
                </button>
              </div>
            )}
          </section>

          <div className="q-radar-source-heading">
            {qLiuyiActive ? (
              <div className="q-radar-review-select">
                <button
                  aria-expanded={reviewMenuOpen}
                  aria-label="切换简报回顾类型"
                  className="q-radar-review-trigger"
                  onClick={(event) => {
                    event.stopPropagation();
                    setMenuOpen(false);
                    setReviewMenuOpen((current) => !current);
                  }}
                  type="button"
                >
                  <span>
                    {sourceReviewLabel} · 共 {sourceCount} 个 · {scanModeLabel(qLiuyiSettings)}
                  </span>
                  <img alt="" src="/figma-assets/q-liuyi/chevron-down.svg" />
                </button>
                {reviewMenuOpen && (
                  <div className="q-radar-review-menu">
                    {REVIEW_MODE_OPTIONS.map((option) => (
                      <button
                        aria-selected={reviewMode === option.id}
                        key={option.id}
                        onClick={() => selectReviewMode(option.id)}
                        role="option"
                        type="button"
                      >
                        <span>{option.label}</span>
                        <span className="q-radar-review-check">
                          {reviewMode === option.id ? "✓" : ""}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <span>按会话回顾 · 已暂停</span>
            )}
          </div>

          <div className="q-radar-source-list-panel">
            <div className="q-radar-source-list">
              {!qLiuyiActive && (
                <div className="q-radar-empty-state">
                  <strong>Q留意现在没有自动看群</strong>
                  <span>打开设置后，我会继续帮你从未读里捞重点。</span>
                </div>
              )}
              {qLiuyiActive && items.length === 0 && (
                <div className="q-radar-empty-state">
                  <strong>当前没有符合设置的简报</strong>
                  <span>可以在设置里打开更多重点类型。</span>
                </div>
              )}
              {qLiuyiActive && reviewMode === "private" && (
                <div className="q-radar-empty-state q-radar-empty-state-private">
                  暂时没有值得留意的未读消息哦！去聊聊吧～
                </div>
              )}
              {visibleItems.map((item) => {
                const avatar = getAvatarInfo(item.name, item.groupId);
                const readSet = readBlockIdsByGroup[item.groupId] ?? new Set();
                return (
                  <article
                    className={`q-radar-source-card ${item.complete ? "is-complete" : ""}`}
                    key={item.groupId}
                  >
                    <div className="q-radar-source-content">
                      <div
                        className="q-radar-source-avatar"
                        style={{ background: avatar.color }}
                      >
                        {avatar.image ? (
                          <img alt="" className="q-radar-source-avatar-image" src={avatar.image} />
                        ) : (
                          <span>{avatar.char}</span>
                        )}
                      </div>
                      <div className="q-radar-source-main">
                        <div className="q-radar-source-title-row">
                          <span className="q-radar-source-name">{item.name}</span>
                          {!item.complete && item.unread > 0 && (
                            <span className="q-radar-source-unread">
                              {formatUnread(item.unread)}
                            </span>
                          )}
                        </div>
                        <div className="q-radar-source-lines">
                          {item.summaryLines.map((line) => {
                            const lineRead =
                              line.blockIds.length > 0 &&
                              line.blockIds.every((blockId) => readSet.has(blockId));
                            return (
                              <div
                                className={`q-radar-source-line ${lineRead ? "is-read" : ""}`}
                                key={line.id}
                                style={{
                                  "--source-line-color": line.color,
                                  "--source-line-tint": line.tint,
                                }}
                              >
                                <span className="q-radar-source-line-kind">
                                  {lineRead ? (
                                    <span aria-hidden="true">✓</span>
                                  ) : (
                                    <>
                                      {line.count}
                                      {line.unit}
                                    </>
                                  )}
                                </span>
                                <span className="q-radar-source-line-tag">
                                  {line.label}
                                </span>
                                <span className="q-radar-source-line-colon">：</span>
                                <span className="q-radar-source-line-text">
                                  {renderSourceSummaryText(line)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                    <button
                      aria-label={`打开 ${item.name} 的未读总结`}
                      className="q-radar-source-open"
                      onClick={() => openConversation(item)}
                      ref={item.groupId === "group-contest" ? contestOpenButtonRef : null}
                      type="button"
                    >
                      <img alt="" src="/figma-assets/q-liuyi/chevron-down.svg" />
                    </button>
                  </article>
                );
              })}
            </div>
          </div>

          <div className="q-radar-footnote">
            <img alt="" src="/figma-assets/q-liuyi/lock-spark.svg" />
            <span>简报由 Q留意 自动生成 · 仅你可见</span>
          </div>

          {!demoMode && tourVisible && (
            <>
              <svg
                aria-hidden="true"
                className="q-radar-brief-tour-overlay"
                preserveAspectRatio="none"
                viewBox="0 0 366 806"
              >
                <defs>
                  <mask id="q-radar-brief-tour-mask">
                    <rect fill="white" height="806" width="366" x="0" y="0" />
                    <rect
                      fill="black"
                      height={tourTargets.settings.height}
                      rx={tourTargets.settings.height / 2}
                      ry={tourTargets.settings.height / 2}
                      width={tourTargets.settings.width}
                      x={tourTargets.settings.left}
                      y={tourTargets.settings.top}
                    />
                    {hasContestItem && (
                      <rect
                        fill="black"
                        height={tourTargets.source.height}
                        rx={tourTargets.source.height / 2}
                        ry={tourTargets.source.height / 2}
                        width={tourTargets.source.width}
                        x={tourTargets.source.left}
                        y={tourTargets.source.top}
                      />
                    )}
                  </mask>
                </defs>
                <rect
                  fill="rgba(2, 6, 23, 0.56)"
                  height="806"
                  mask="url(#q-radar-brief-tour-mask)"
                  width="366"
                  x="0"
                  y="0"
                />
              </svg>
              <button
                aria-label="关闭 Q留意简报引导"
                className="q-radar-brief-tour-catcher"
                onClick={() => setTourVisible(false)}
                type="button"
              />
              <div
                className="q-radar-brief-tour-bubble q-radar-brief-tour-bubble-settings"
                style={{
                  "--tour-left": `${
                    tourTargets.settings.left - 8 - RADAR_TOUR_BUBBLE_WIDTHS.settings
                  }px`,
                  "--tour-top": `${tourTargets.settings.centerY}px`,
                }}
              >
                点击此处查看Q留意相关设置
              </div>
              {hasContestItem && (
                <div
                  className="q-radar-brief-tour-bubble q-radar-brief-tour-bubble-source"
                  style={{
                    "--tour-left": `${
                      tourTargets.source.left - 8 - RADAR_TOUR_BUBBLE_WIDTHS.source
                    }px`,
                    "--tour-top": `${tourTargets.source.centerY}px`,
                  }}
                >
                  点击可跳转进入该会话，我已经为你把值得留意的未读消息整理成了卡片。
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
