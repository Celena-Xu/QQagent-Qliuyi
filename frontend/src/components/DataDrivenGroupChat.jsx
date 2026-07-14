import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import AutoQaPopover from "./AutoQaPopover";
import { getChatBubbleStyle } from "./chatBubbleLayout";
import {
  getInitialGroupTourStep,
  markGroupTourSeen,
} from "./groupTourState";
import {
  GROUP_SUMMARY_SHEET_TOUR_ID,
  hasTourBeenSeen,
  markTourSeen,
} from "./tourSeenState";
import {
  createAutoQaFallbackSuggestion,
  createAutoQaSuggestion,
  findAutoQaEvidence,
  hasAutoQaQuestionKeyword,
} from "../engine/autoQaAgent";
import {
  isGroupFileMessage,
  visibleGroupMessages,
  visibleSummaryBlocksForGroup,
} from "../data/groupVisibility";
import { getGroupMemberCount } from "../data/groupMemberCounts";
import { getGroupSenderAvatar } from "../data/groupAvatars";
import {
  BRIEFING_TAG_PRIORITY,
  getBlockBriefingTagId,
  getSummaryBlockCategory,
  getSummaryBlockQCategory,
  isSummaryBlockQImportant,
} from "../engine/summaryEngine";
import {
  feedbackValueOf,
  preferenceExplanationText,
} from "../engine/summaryFeedbackOptions";
import SummaryFeedbackMenu from "./SummaryFeedbackMenu";
import SummaryNicknameText from "./SummaryNicknameText";
import SummaryReminderButton from "./SummaryReminderButton";
import TwoLineExpandableSummary from "./TwoLineExpandableSummary";

const imgIcon = "/figma-assets/d296ddd7e6160728acff22de99964b74dba3398b.svg";
const imgIcon1 = "/figma-assets/08176d9c78484e293b37d4a77b0d0fdf88521590.svg";
const img2 = "/figma-assets/5f5ec65b7f4f7bd2035f3eda44ddc31efe42ef66.svg";
const imgUserAvatar = "/figma-assets/0d52ffc5910b9955f9a4f80cdcd4ef2f4f3380d4.png";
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
const imgKeyboardEmoji = "/figma-assets/keyboard-emoji.svg";
const imgKeyboardMic = "/figma-assets/keyboard-mic.svg";
const imgQLiuyiSpark = "/figma-assets/q-liuyi/spark.svg";
const imgQLiuyiTodo = "/figma-assets/q-liuyi/actions/todo.svg";
const imgQLiuyiAsk = "/figma-assets/q-liuyi/actions/ask.svg";
const imgQLiuyiTopic = "/figma-assets/q-liuyi/actions/topic.svg";

const SUMMARY_CATEGORY_STYLES = {
  mention: {
    label: "提到我",
    color: "#ff655d",
    tint: "rgba(255, 101, 93, 0.1)",
  },
  topic: {
    label: "新话题",
    color: "#ff9500",
    tint: "rgba(255, 149, 0, 0.1)",
  },
  activity: {
    label: "约局/活动",
    color: "#007aff",
    tint: "rgba(0, 122, 255, 0.08)",
  },
  other: {
    label: "其他内容",
    color: "#8e8e93",
    tint: "rgba(142, 142, 147, 0.1)",
  },
};

const SUMMARY_TRIGGER_CHIPS = {
  ddl: {
    label: "行动",
    color: "#007aff",
    tint: "rgba(0, 122, 255, 0.08)",
  },
  file: {
    label: "文件",
    color: "#007aff",
    tint: "rgba(0, 122, 255, 0.08)",
  },
  vote: {
    label: "投票",
    color: "#5856d6",
    tint: "rgba(88, 86, 214, 0.08)",
  },
};
const SPECIAL_ATTENTION_CHIP = {
  label: "特别留意",
  color: "#af52de",
  tint: "rgba(175, 82, 222, 0.1)",
};
const SUMMARY_SHEET_FILTER_OPTIONS = [
  { id: "special", label: "特别留意", chip: SPECIAL_ATTENTION_CHIP },
  { id: "mention", label: "提到我", chip: SUMMARY_CATEGORY_STYLES.mention },
  { id: "topic", label: "新话题", chip: SUMMARY_CATEGORY_STYLES.topic },
  { id: "activity", label: "约局/活动", chip: SUMMARY_CATEGORY_STYLES.activity },
];

const DAY_MINUTES = 1440;
const DEMO_CURRENT_DAY_MAX_TIME = "22:41";
const DEMO_RECENT_UNREAD_START_TIME = "16:41";
const DEMO_COLLAPSED_UNREAD_START_TIME = "16:32";
const CHAT_SCREEN_HEIGHT = 820;
const TIME_RAIL_TOP = 100;
const TIME_RAIL_BOTTOM = 130;
const TOUR_BUBBLE_ARROW_TIP_Y = 22.5;
const TOUR_BUBBLE_ARROW_TIP_X_FROM_RIGHT = -6.86;
const TIMELINE_JUMP_SCROLL = "timeline-fast";
const TIMELINE_JUMP_MAX_MS = 820;
const TIMELINE_JUMP_MIN_MS = 180;
const SUMMARY_DISMISS_ANIMATION_MS = 280;
const SUMMARY_SHEET_MIN_HEIGHT = 112;
const SUMMARY_SHEET_DEFAULT_HEIGHT = 450;
const SUMMARY_SHEET_MAX_HEIGHT = 710;
const SUMMARY_SHEET_COLLAPSE_SNAP_HEIGHT = 188;
const SUMMARY_SHEET_COLLAPSE_SETTLE_MS = 260;
const SUMMARY_SHEET_COLLAPSED_BAR_HEIGHT = 43;
const NEW_BUTTON_DEFAULT_TOP = 153;
const NEW_BUTTON_HEIGHT = 28;
const NEW_BUTTON_SAFE_GAP = 14;
const PINYIN_KEY_ROWS = [
  ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"],
  ["a", "s", "d", "f", "g", "h", "j", "k", "l"],
  ["z", "x", "c", "v", "b", "n", "m"],
];
const PINYIN_CANDIDATES = {
  bu: ["不", "部", "步"],
  dao: ["到", "道", "倒"],
  deng: ["等", "登", "灯"],
  dengxia: ["等下", "等一下"],
  de: ["的", "得", "地"],
  hao: ["好", "号", "耗"],
  haode: ["好的", "好嘞"],
  kan: ["看", "砍"],
  kankan: ["看看", "看一看"],
  keyi: ["可以", "可"],
  le: ["了", "乐"],
  ma: ["吗", "嘛", "马"],
  mei: ["没", "每", "美"],
  mingbai: ["明白", "明白了"],
  ni: ["你", "呢", "尼"],
  shenme: ["什么", "什"],
  shi: ["是", "时", "事"],
  shoudao: ["收到", "收到了"],
  wo: ["我", "喔", "握"],
  women: ["我们", "我门"],
  wokankan: ["我看看", "我看下"],
  yao: ["要", "邀", "咬"],
  you: ["有", "又", "由"],
  zai: ["在", "再", "载"],
  zhe: ["这", "着", "者"],
  zhidao: ["知道", "知道了"],
};
const QUICK_CHINESE_SUGGESTIONS = ["收到", "我看看", "好的"];
const GROUP_AGENT_ACTIONS = [
  {
    id: "unread",
    iconType: "unread",
    label: "未读速览",
    prompt: null,
  },
  {
    id: "ask",
    icon: imgQLiuyiAsk,
    label: "群聊提问",
    prompt: null,
  },
  {
    id: "topics",
    icon: imgQLiuyiTopic,
    label: "话题整理",
    prompt: "整理这个群最近的话题，说不定除了你给我整理的卡片，还会有其他我感兴趣的东西！",
  },
  {
    id: "todo",
    icon: imgQLiuyiTodo,
    label: "待办提取",
    prompt: "帮我提取这个群的待办事项",
  },
  {
    id: "special",
    iconType: "heart",
    label: "特别留意",
    prompt: null,
  },
];
const GROUP_AGENT_MENU_CLOSE_MS = 580;
const GROUP_SUMMARY_SHEET_ICON_CLOSE_MS = 580;
const GROUP_TOUR_INPUT_STEP = "entry-input";
const GROUP_AUTO_QA_PREFILLS = {
  "group-close": "泡泡你男朋友跟我们去唱歌吗？",
  "group-contest": "作品提交格式是什么？",
  "group-game": "今晚开黑有什么重点？",
  "group-hobby": "周六杏梅尖登山怎么安排？",
  "group-intern": "有没有开放世界游戏的实习啊？",
};
const AUTO_QA_EXPLICIT_FILE_PATTERN =
  /群文件|上传.*(文件|文档)|文件.*(上传|下载|查看|打开|收藏)|\[文件\]|\[上传文件\]/i;
const AUTO_QA_FILE_ARTIFACT_PATTERN =
  /FAQ|指南|清单|汇总|面经|JD表|岗位表|轨迹|gpx|xlsx?|xls|pdf|docx?|pptx?/i;
const AUTO_QA_SPECIFIC_FILE_ARTIFACT_PATTERN =
  /FAQ|指南|清单|汇总|面经|JD表|岗位表|轨迹/i;
const FILE_EXTENSION_TERMS = new Set(["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "gpx", "v2"]);
const groupLocalMessagesStore = new Map();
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

function clockMinutes(time) {
  const timePart = String(time).trim().split(/\s+/).pop() ?? "00:00";
  const [hour, minute] = timePart.split(":").map(Number);
  return hour * 60 + minute;
}

function timelineMinutes(time) {
  const text = String(time).trim();
  const [datePart] = text.split(/\s+/);
  const dateMatch = /^(\d{1,2})-(\d{1,2})$/.exec(datePart);

  if (!dateMatch) return clockMinutes(text);

  const [, month, day] = dateMatch.map(Number);
  return (month * 31 + day) * DAY_MINUTES + clockMinutes(text);
}

function deltaMinutes(previous, current) {
  let delta = clockMinutes(current) - clockMinutes(previous);
  if (delta < -720) delta += DAY_MINUTES;
  return delta;
}

function relativeMinutes(time, anchor) {
  let value = timelineMinutes(time) - timelineMinutes(anchor);
  if (value < 0) value += DAY_MINUTES;
  return value;
}

function shouldShowTime(messages, message, index) {
  if (!message.date && message.time > DEMO_CURRENT_DAY_MAX_TIME) return false;
  if (index === 0) return true;
  return deltaMinutes(messages[index - 1].time, message.time) >= 5;
}

function messageTimeSeparatorText(message) {
  return message.date ? `${message.date} ${message.time}` : message.time;
}

function triggerText(triggerType) {
  if (triggerType === "at-me") return "@提醒";
  if (triggerType === "file-upload") return "文件";
  if (triggerType === "ddl-mention") return "行动";
  if (triggerType === "batch") return "批量";
  if (triggerType === "vote") return "投票";
  if (triggerType === "id-collection") return "收集";
  if (triggerType === "schedule") return "活动";
  if (triggerType === "faq") return "FAQ";
  if (triggerType === "faq-repeat") return "重复";
  return "安静窗口";
}

function getPinyinCandidates(text) {
  const value = text.trim().toLowerCase();
  if (!value) return [];
  return PINYIN_CANDIDATES[value] ?? [value];
}

function getStoredGroupLocalMessages(groupId) {
  return groupLocalMessagesStore.get(groupId) ?? [];
}

function setStoredGroupLocalMessages(groupId, localMessages) {
  groupLocalMessagesStore.set(groupId, localMessages);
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

function ChatQLiuyiRadarIcon() {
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

function GroupSummaryRefreshIcon() {
  return (
    <svg
      aria-hidden="true"
      className="group-summary-sheet-refresh-icon"
      fill="none"
      viewBox="0 0 16 16"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M13.2 7.35A5.18 5.18 0 0 0 3.88 4.64"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.45"
      />
      <path
        d="M12.98 3.96v3.39H9.6"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.45"
      />
      <path
        d="M2.8 8.65a5.18 5.18 0 0 0 9.32 2.71"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.45"
      />
      <path
        d="M3.02 12.04V8.65H6.4"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.45"
      />
    </svg>
  );
}

function GroupActionUnreadIcon() {
  return (
    <svg
      aria-hidden="true"
      className="group-agent-action-svg"
      fill="none"
      viewBox="0 0 20 20"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M1.71833 9.71C1.64888 9.8971 1.64888 10.1029 1.71833 10.29C2.39475 11.9301 3.54293 13.3325 5.01731 14.3193C6.49169 15.306 8.22587 15.8328 10 15.8328C11.7741 15.8328 13.5083 15.306 14.9827 14.3193C16.4571 13.3325 17.6052 11.9301 18.2817 10.29C18.3511 10.1029 18.3511 9.8971 18.2817 9.71C17.6052 8.06988 16.4571 6.66753 14.9827 5.68075C13.5083 4.69396 11.7741 4.16718 10 4.16718C8.22587 4.16718 6.49169 4.69396 5.01731 5.68075C3.54293 6.66753 2.39475 8.06988 1.71833 9.71Z"
        stroke="#8E8E93"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.73333"
      />
      <path
        d="M10 12.5C11.3807 12.5 12.5 11.3807 12.5 10C12.5 8.61929 11.3807 7.5 10 7.5C8.61929 7.5 7.5 8.61929 7.5 10C7.5 11.3807 8.61929 12.5 10 12.5Z"
        stroke="#8E8E93"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.73333"
      />
    </svg>
  );
}

function GroupActionHeartIcon() {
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

function getTimeRailPositions(blocks) {
  if (blocks.length === 0) return [];
  if (blocks.length === 1) return [50];

  const anchor = blocks[0].timeStart;
  const allStart = relativeMinutes(blocks[0].timeStart, anchor);
  const allEnd = relativeMinutes(blocks[blocks.length - 1].timeEnd, anchor);
  const totalRange = allEnd - allStart || 1;
  const minPct = 4;
  const maxPct = 90;
  const railHeight = CHAT_SCREEN_HEIGHT - TIME_RAIL_TOP - TIME_RAIL_BOTTOM;
  const avoidStartPct =
    ((NEW_BUTTON_DEFAULT_TOP - NEW_BUTTON_SAFE_GAP - TIME_RAIL_TOP) / railHeight) * 100;
  const avoidEndPct =
    ((NEW_BUTTON_DEFAULT_TOP + NEW_BUTTON_HEIGHT + NEW_BUTTON_SAFE_GAP - TIME_RAIL_TOP) /
      railHeight) *
    100;
  const beforeAvoidLength = Math.max(0, avoidStartPct - minPct);
  const afterAvoidLength = Math.max(0, maxPct - avoidEndPct);
  const availableLength = beforeAvoidLength + afterAvoidLength || maxPct - minPct;
  const minGap = Math.min(8, availableLength / (blocks.length - 1));
  const positions = blocks.map((block, index) => {
    const midTime =
      (relativeMinutes(block.timeStart, anchor) + relativeMinutes(block.timeEnd, anchor)) / 2;
    const timePct = ((midTime - allStart) / totalRange) * 100;
    const timeVirtualPct =
      timePct <= avoidStartPct
        ? Math.max(0, timePct - minPct)
        : timePct >= avoidEndPct
          ? beforeAvoidLength + (timePct - avoidEndPct)
          : timePct < (avoidStartPct + avoidEndPct) / 2
            ? beforeAvoidLength
            : beforeAvoidLength + minGap;
    const evenVirtualPct = (index / (blocks.length - 1)) * availableLength;

    // Demo timeline points should stay readable and route around the fixed top-right unread button.
    return Math.max(0, Math.min(availableLength, timeVirtualPct * 0.25 + evenVirtualPct * 0.75));
  });

  for (let index = 1; index < positions.length; index += 1) {
    positions[index] = Math.max(positions[index], positions[index - 1] + minGap);
  }

  positions[positions.length - 1] = Math.min(availableLength, positions[positions.length - 1]);

  for (let index = positions.length - 2; index >= 0; index -= 1) {
    positions[index] = Math.min(positions[index], positions[index + 1] - minGap);
  }

  return positions.map((virtualPct) =>
    virtualPct <= beforeAvoidLength
      ? minPct + virtualPct
      : avoidEndPct + (virtualPct - beforeAvoidLength),
  );
}

function MessageBubble({ message }) {
  return (
    <div
      className={`game-intern-bubble ${
        message.isMine ? "game-intern-bubble-mine" : ""
      }`}
      style={getChatBubbleStyle(message.text)}
    >
      {message.text}
    </div>
  );
}

function ChatMessage({ avatar, message, index, isHighlighted, messages }) {
  return (
    <>
      {shouldShowTime(messages, message, index) ? (
        <div className="game-intern-time-separator">
          {messageTimeSeparatorText(message)}
        </div>
      ) : null}
      <div
        className={`game-intern-message ${
          message.isMine ? "game-intern-message-mine" : ""
        } ${isHighlighted ? "game-intern-msg-highlight" : ""}`}
        id={message.id}
      >
        {!message.isMine && <img alt="" className="game-intern-avatar" src={avatar} />}
        <div className="game-intern-message-body">
          {!message.isMine && (
            <div className="game-intern-sender-row">
              <span className="game-intern-level">LV4</span>
              <span>{message.sender}</span>
            </div>
          )}
          <MessageBubble message={message} />
        </div>
        {message.isMine && (
          <img alt="我" className="game-intern-avatar game-intern-avatar-mine" src={imgUserAvatar} />
        )}
      </div>
    </>
  );
}

function chipsForInlineSummary(block) {
  if (!isSummaryBlockQImportant(block)) return [SUMMARY_CATEGORY_STYLES.other];

  const category = getSummaryBlockCategory(block);
  const chips = block.specialAttention ? [SPECIAL_ATTENTION_CHIP] : [];
  let triggerChip = null;
  if (block.triggerType === "vote") {
    triggerChip = SUMMARY_TRIGGER_CHIPS.vote;
  } else if (block.triggerType === "file-upload" || block.triggerType === "link") {
    triggerChip = SUMMARY_TRIGGER_CHIPS.file;
  } else if (block.triggerType === "ddl-mention" || block.triggerType === "id-collection") {
    triggerChip = SUMMARY_TRIGGER_CHIPS.ddl;
  }

  if (block.specialAttention && triggerChip) {
    return [...chips, triggerChip].slice(0, 2);
  }

  chips.push(SUMMARY_CATEGORY_STYLES[category] ?? SUMMARY_CATEGORY_STYLES.topic);
  if (triggerChip) chips.push(triggerChip);

  return chips.slice(0, 2);
}

function inlineSummaryColor(block) {
  if (!isSummaryBlockQImportant(block)) return SUMMARY_CATEGORY_STYLES.other.color;
  if (block.specialAttention) return SPECIAL_ATTENTION_CHIP.color;

  const category = getSummaryBlockCategory(block);
  return SUMMARY_CATEGORY_STYLES[category]?.color ?? SUMMARY_CATEGORY_STYLES.topic.color;
}

function summaryBlockMessageCount(block) {
  const [start = 0, end = start] = block.messageRange ?? [];
  return Math.max(1, end - start + 1);
}

function isRecentDemoUnreadMessage(message) {
  if (!message || message.date) return false;
  return (
    message.time >= DEMO_RECENT_UNREAD_START_TIME &&
    message.time <= DEMO_CURRENT_DAY_MAX_TIME
  );
}

function summarySheetCategoryCounts(blocks) {
  return blocks.reduce(
    (counts, block) => {
      const category = getBlockBriefingTagId(block);
      if (category === "mention") counts.mention += 1;
      else if (category === "activity") counts.activity += 1;
      else if (category === "special") counts.special += 1;
      else if (category) counts.topic += 1;
      return counts;
    },
    { mention: 0, topic: 0, activity: 0, special: 0 },
  );
}

function summarySheetCategoryReadCounts(blocks, readBlockIds) {
  return blocks.reduce(
    (counts, block) => {
      if (!readBlockIds?.has(block.id)) return counts;

      const category = getBlockBriefingTagId(block);
      if (category === "mention") counts.mention += 1;
      else if (category === "activity") counts.activity += 1;
      else if (category === "special") counts.special += 1;
      else if (category) counts.topic += 1;
      return counts;
    },
    { mention: 0, topic: 0, activity: 0, special: 0 },
  );
}

function summarySheetCategoryUnreadCounts(categoryCounts, categoryReadCounts) {
  return {
    activity: Math.max(0, categoryCounts.activity - (categoryReadCounts.activity ?? 0)),
    mention: Math.max(0, categoryCounts.mention - (categoryReadCounts.mention ?? 0)),
    special: Math.max(0, categoryCounts.special - (categoryReadCounts.special ?? 0)),
    topic: Math.max(0, categoryCounts.topic - (categoryReadCounts.topic ?? 0)),
  };
}

function summarySheetCategoryItems(categoryCounts) {
  const itemByKey = {
    activity: {
      key: "activity",
      count: categoryCounts.activity,
      text: `${categoryCounts.activity}场约局`,
      style: SUMMARY_CATEGORY_STYLES.activity,
    },
    mention: {
      key: "mention",
      count: categoryCounts.mention,
      text: `${categoryCounts.mention}条提到你`,
      style: SUMMARY_CATEGORY_STYLES.mention,
    },
    special: {
      key: "special",
      count: categoryCounts.special,
      text: `${categoryCounts.special}条特别留意`,
      style: SPECIAL_ATTENTION_CHIP,
    },
    topic: {
      key: "topic",
      count: categoryCounts.topic,
      text: `${categoryCounts.topic}个新话题`,
      style: SUMMARY_CATEGORY_STYLES.topic,
    },
  };

  return BRIEFING_TAG_PRIORITY
    .map((key) => itemByKey[key])
    .filter((item) => item?.count > 0);
}

function filterSummarySheetBlocks(blocks, filterMode) {
  if (filterMode === "all") return blocks;
  if (filterMode === "important") return blocks.filter(isSummaryBlockQImportant);
  if (filterMode === "special") return blocks.filter((block) => block.specialAttention);
  return blocks.filter(
    (block) => !block.specialAttention && getSummaryBlockQCategory(block) === filterMode,
  );
}

function summaryFilterEmptyCopy(filterMode) {
  if (filterMode === "special") {
    return {
      title: "当前没有特别留意",
      description: "命中特别关注规则的内容会出现在这里。",
    };
  }

  if (filterMode === "mention") {
    return {
      title: "当前没有提到你的内容",
      description: "@你、需要你处理的消息会出现在这里。",
    };
  }

  if (filterMode === "topic") {
    return {
      title: "当前没有新话题",
      description: "值得接上的讨论会出现在这里。",
    };
  }

  if (filterMode === "activity") {
    return {
      title: "当前没有约局活动",
      description: "约局、投票和活动安排会出现在这里。",
    };
  }

  return {
    title: "当前没有重要项",
    description: "提到你、需要你处理的消息会出现在这里。",
  };
}

function summarySheetEndText(filterMode) {
  const option = SUMMARY_SHEET_FILTER_OPTIONS.find((item) => item.id === filterMode);
  if (option) return option.label;
  return filterMode === "important" ? "重要" : "全部未读消息";
}

function summarySheetDateKey(block) {
  const text = String(block.timeEnd ?? block.timeStart ?? "");
  const match = /^(\d{1,2})-(\d{1,2})/.exec(text);
  return match ? `${match[1].padStart(2, "0")}-${match[2].padStart(2, "0")}` : "today";
}

function summarySheetDateLabel(key, index) {
  if (key === "today" || index === 0) return "今天";
  if (index === 1) return "昨天";
  const [month, day] = key.split("-");
  return `${Number(month)}月${Number(day)}日`;
}

function groupSummarySheetBlocksByDate(blocks) {
  const grouped = new Map();
  for (const block of blocks) {
    const key = summarySheetDateKey(block);
    grouped.set(key, [...(grouped.get(key) ?? []), block]);
  }

  return [...grouped.keys()]
    .sort((a, b) => {
      if (a === "today" && b !== "today") return -1;
      if (b === "today" && a !== "today") return 1;
      return Number(b.replace("-", "")) - Number(a.replace("-", ""));
    })
    .map((key, index) => ({
      key,
      label: summarySheetDateLabel(key, index),
      blocks: grouped.get(key) ?? [],
    }));
}

function fileDisplayName(message) {
  return String(message?.text ?? "")
    .replace(/^\s*(\[上传文件\]|\[文件\])\s*/u, "")
    .trim() || "群文件";
}

function normalizeAutoQaSearchText(value) {
  return String(value ?? "").toLowerCase().replace(/\s+/g, "");
}

function autoQaSearchText(autoQa) {
  return normalizeAutoQaSearchText(
    [
      autoQa?.answer,
      ...(autoQa?.evidence?.messages ?? []).map(
        (message) => `${message.sender ?? ""} ${message.text ?? ""}`,
      ),
    ]
      .filter(Boolean)
      .join(" "),
  );
}

function fileLabelTerms(message) {
  return [
    ...new Set(
      fileDisplayName(message)
        .match(/[a-z0-9]+|[\u4e00-\u9fff]+/gi)
        ?.map((term) => term.toLowerCase())
        .filter((term) => term.length >= 2) ?? [],
    ),
  ];
}

function findAutoQaFileTarget(autoQa, messages = []) {
  if (!autoQa || autoQa.status === "loading") return null;

  const fileCandidates = messages
    .map((message, index) => ({ index, message }))
    .filter(({ message }) => isGroupFileMessage(message));
  if (fileCandidates.length === 0) return null;

  const evidenceMessages = autoQa.evidence?.messages ?? [];
  const evidenceFile = evidenceMessages.find(isGroupFileMessage);
  if (evidenceFile) {
    return (
      fileCandidates.find(({ message }) => message.id === evidenceFile.id)?.message ??
      fileCandidates.find(
        ({ message }) =>
          message.text === evidenceFile.text &&
          message.sender === evidenceFile.sender &&
          message.time === evidenceFile.time,
      )?.message ??
      null
    );
  }

  const searchText = autoQaSearchText(autoQa);
  const hasExplicitFileSignal = AUTO_QA_EXPLICIT_FILE_PATTERN.test(searchText);
  const hasArtifactSignal = AUTO_QA_FILE_ARTIFACT_PATTERN.test(searchText);
  const hasSpecificArtifactSignal = AUTO_QA_SPECIFIC_FILE_ARTIFACT_PATTERN.test(searchText);
  if (!hasExplicitFileSignal && !hasArtifactSignal) return null;

  const anchorIndex = messages.findIndex((message) => message.id === autoQa.anchorMessageId);
  const safeAnchorIndex = anchorIndex >= 0 ? anchorIndex : fileCandidates[fileCandidates.length - 1].index;
  const scoredCandidates = fileCandidates
    .map(({ index, message }) => {
      const distance = Math.abs(index - safeAnchorIndex);
      const terms = fileLabelTerms(message);
      const labelScore = terms.reduce((score, term) => {
        if (!searchText.includes(term)) return score;
        return score + (FILE_EXTENSION_TERMS.has(term) ? 1 : Math.min(18, term.length * 4));
      }, 0);
      const distanceScore = Math.max(0, 12 - distance * 0.8);
      const explicitScore = hasExplicitFileSignal && distance <= 12 ? 8 : 0;

      return {
        labelScore,
        message,
        score: labelScore + distanceScore + explicitScore,
      };
    })
    .sort((a, b) => b.score - a.score);

  const best = scoredCandidates[0];
  if (!best) return null;
  if (hasSpecificArtifactSignal && best.labelScore <= 0) return null;
  if (hasExplicitFileSignal && best.score >= 5) return best.message;
  return best.score >= 10 ? best.message : null;
}

function getTourTimelineBlockIndex(blocks, activeBlockId) {
  if (blocks.length === 0) return -1;

  const activeIndex = activeBlockId
    ? blocks.findIndex((block) => block.id === activeBlockId)
    : -1;
  if (activeIndex >= 0) return activeIndex;

  const namedTimelineIndex = blocks.findIndex((block) =>
    [block.id, block.title, block.summary, block.headline]
      .filter(Boolean)
      .some((text) => String(text).includes("时间线")),
  );
  if (namedTimelineIndex >= 0) return namedTimelineIndex;

  return Math.min(3, blocks.length - 1);
}

function tourTimelineBubbleStyle(blocks, activeBlockId) {
  const targetIndex = getTourTimelineBlockIndex(blocks, activeBlockId);
  if (targetIndex < 0) return undefined;

  const positions = getTimeRailPositions(blocks);
  const railHeight = CHAT_SCREEN_HEIGHT - TIME_RAIL_TOP - TIME_RAIL_BOTTOM;
  const dotCenterY = TIME_RAIL_TOP + (railHeight * positions[targetIndex]) / 100;
  const bubbleRight = 39 - TOUR_BUBBLE_ARROW_TIP_X_FROM_RIGHT;

  return {
    "--tour-bubble-right": `${bubbleRight}px`,
    "--tour-bubble-top": `${dotCenterY - TOUR_BUBBLE_ARROW_TIP_Y}px`,
  };
}

function InlineSummaryCard({
  block,
  reminder,
  onCancelReminder,
  onFeedback,
  onScheduleReminder,
}) {
  const color = inlineSummaryColor(block);
  const headline = block.headline ?? block.title;
  const fullSummary = block.fullSummary ?? block.summary ?? block.brief;
  const collapsedSummary = fullSummary ?? block.brief ?? block.summary;
  const hasHiddenSummary = fullSummary !== collapsedSummary;
  const msgCount = block.messageRange[1] - block.messageRange[0] + 1;
  const chips = chipsForInlineSummary(block);
  const bodyRef = useRef(null);
  const dismissTimerRef = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [expandable, setExpandable] = useState(false);
  const [dismissing, setDismissing] = useState(false);
  const displaySummary = expanded ? fullSummary : collapsedSummary;

  useEffect(() => {
    return () => {
      if (dismissTimerRef.current) {
        window.clearTimeout(dismissTimerRef.current);
      }
    };
  }, []);

  useLayoutEffect(() => {
    if (hasHiddenSummary) {
      setExpandable(true);
      return;
    }

    if (expanded) return;

    const body = bodyRef.current;
    if (!body) return;
    setExpandable(body.scrollHeight > body.clientHeight + 1);
  }, [collapsedSummary, expanded, hasHiddenSummary]);

  function handleFeedback(feedback) {
    if (feedback?.reason === "expired" || feedback?.value === "dismissed") {
      if (dismissing) return;
      setDismissing(true);
      dismissTimerRef.current = window.setTimeout(() => {
        onFeedback(feedback);
      }, SUMMARY_DISMISS_ANIMATION_MS);
      return;
    }

    onFeedback(feedback);
  }

  return (
    <div
      className={`summary-inline-card ${isSummaryBlockQImportant(block) ? "" : "is-muted"} ${
        dismissing ? "is-dismissing" : ""
      }`}
      id={getSummaryCardId(block.id)}
      style={{ "--summary-color": color }}
    >
      <div className="summary-inline-card-glow" />
      <div className="summary-inline-header">
        <div className="summary-inline-chips">
          {chips.map((chip) => (
            <span
              className="summary-inline-chip"
              key={`${block.id}-${chip.label}`}
              style={{ "--chip-color": chip.color, "--chip-tint": chip.tint }}
            >
              <span className="summary-inline-chip-dot" />
              {chip.label}
            </span>
          ))}
        </div>
        <span className="summary-inline-time">{block.timeStart}–{block.timeEnd}</span>
      </div>
      <div className="summary-inline-title">
        <SummaryNicknameText groupId={block.groupId} text={headline} />
      </div>
      {!expanded && expandable ? (
        <TwoLineExpandableSummary
          buttonLabel="点击展开"
          className="summary-inline-body has-expand-control"
          onToggle={() => setExpanded(true)}
          renderText={(value) => (
            <SummaryNicknameText groupId={block.groupId} text={value} />
          )}
          text={displaySummary}
        />
      ) : (
        <div
          className={`summary-inline-body ${expanded ? "is-expanded" : ""} ${
            expandable ? "has-expand-control" : ""
          }`}
          ref={bodyRef}
        >
          <SummaryNicknameText groupId={block.groupId} text={displaySummary} />
          {expandable && (
            <button
              className="summary-expand-button"
              onClick={() => setExpanded((current) => !current)}
              type="button"
            >
              {expanded ? "收起" : "点击展开"}
            </button>
          )}
        </div>
      )}
      {preferenceExplanationText(block) && (
        <div className="summary-preference-explanation">
          {preferenceExplanationText(block)}
        </div>
      )}
      <div className="summary-inline-footer">
        <div className="summary-inline-meta">
          <span className="summary-inline-related-icon" />
          {msgCount} 条相关
        </div>
        <div className="summary-inline-actions">
          <SummaryReminderButton
            block={block}
            reminder={reminder}
            onCancelReminder={onCancelReminder}
            onScheduleReminder={onScheduleReminder}
          />
          <SummaryFeedbackMenu
            block={block}
            feedback={block.feedback}
            onFeedback={handleFeedback}
          />
        </div>
      </div>
    </div>
  );
}

function GroupSummarySheetText({ collapsedText, fullText, groupId }) {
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
          <SummaryNicknameText groupId={groupId} text={value} />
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
      <SummaryNicknameText groupId={groupId} text={displayText} />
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

function GroupSummarySheetBlock({
  block,
  cardRef,
  dismissing,
  isFirstSheetBlock = false,
  isRead = false,
  onCancelReminder,
  onFeedback,
  onScheduleReminder,
  onView,
  reminder,
}) {
  const chips = chipsForInlineSummary(block);
  const color = inlineSummaryColor(block);
  const headline = block.headline ?? block.title;
  const fullSummary = block.fullSummary ?? block.summary ?? block.brief;
  const collapsedSummary = fullSummary ?? block.brief ?? block.summary;
  const msgCount = summaryBlockMessageCount(block);
  const preferenceText = preferenceExplanationText(block);

  function shouldViewSourceFromCardClick(event) {
    if (dismissing) return false;

    const card = event.currentTarget.querySelector(".single-unread-card");
    const viewButton = event.currentTarget.querySelector(".single-unread-view-button");
    if (!card || !viewButton) return false;

    const cardRect = card.getBoundingClientRect();
    const buttonRect = viewButton.getBoundingClientRect();
    const { clientX, clientY } = event;
    const withinButtonColumn =
      clientX >= buttonRect.left &&
      clientX <= buttonRect.right &&
      clientY >= Math.max(cardRect.top, buttonRect.top - 50) &&
      clientY <= cardRect.bottom;
    const withinButtonRightSide =
      clientX >= buttonRect.right &&
      clientX <= cardRect.right &&
      clientY >= cardRect.top &&
      clientY <= cardRect.bottom;

    return withinButtonColumn || withinButtonRightSide;
  }

  return (
    <article
      className={`single-unread-block group-summary-sheet-block ${
        isSummaryBlockQImportant(block) ? "" : "is-muted"
      } ${dismissing ? "is-dismissing" : ""} ${
        isFirstSheetBlock ? "is-first-summary-sheet-block" : ""
      } ${isRead ? "is-read" : ""}`}
      onClick={(event) => {
        if (shouldViewSourceFromCardClick(event)) onView(block);
      }}
      ref={isFirstSheetBlock ? cardRef : undefined}
      style={{ "--block-color": color }}
    >
      <span className="single-unread-block-node">
        {isRead && <span className="single-unread-block-node-check" aria-hidden="true">✓</span>}
      </span>
      <div className={`single-unread-card ${preferenceText ? "has-preference-explanation" : ""}`}>
        <div className="single-unread-card-glow" style={{ "--block-color": color }} />
        <div className="single-unread-card-topline">
          <div className="single-unread-chips">
            {chips.map((chip) => (
              <span
                className="single-unread-chip"
                key={`${block.id}-${chip.label}`}
                style={{ "--chip-color": chip.color, "--chip-tint": chip.tint }}
              >
                <span className="single-unread-chip-dot" />
                {chip.label}
              </span>
            ))}
          </div>
          <div className="single-unread-topline-meta">
            {isRead ? (
              <span className="single-unread-read-tag">
                <span className="single-unread-read-tag-check" aria-hidden="true">✓</span>
                已查看
              </span>
            ) : (
              <div className="single-unread-related">
                <span className="single-unread-related-icon" />
                {msgCount} 条相关
              </div>
            )}
            <span className="single-unread-time">{String(block.timeEnd ?? "").split(/\s+/).pop()}</span>
          </div>
        </div>
        <div className="single-unread-card-title">
          <SummaryNicknameText groupId={block.groupId} text={headline} />
        </div>
        <GroupSummarySheetText
          collapsedText={collapsedSummary}
          fullText={fullSummary}
          groupId={block.groupId}
        />
        {preferenceText && (
          <div className="summary-preference-explanation">{preferenceText}</div>
        )}
        <div className="single-unread-card-footer">
          <div className="single-unread-feedback-actions">
            <SummaryFeedbackMenu
              block={block}
              feedback={block.feedback}
              onFeedback={(feedback) => onFeedback(block, feedback)}
            />
          </div>
          <div className="single-unread-actions">
            <div className="single-unread-action-pair">
              <SummaryReminderButton
                block={block}
                reminder={reminder}
                onCancelReminder={onCancelReminder}
                onScheduleReminder={onScheduleReminder}
              />
              <button
                className={`single-unread-view-button ${isRead ? "is-revisit" : ""}`}
                onClick={(event) => {
                  event.stopPropagation();
                  if (!dismissing) onView(block);
                }}
                type="button"
              >
                {isRead ? "再次定位" : "定位原文"}
                <img alt="" aria-hidden="true" src="/figma-assets/q-liuyi/summary/view-arrow.svg" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

function GroupUnreadSummarySheet({
  allBlocksRead = false,
  blocks,
  closing = false,
  collapsingToBar = false,
  firstCardRef,
  groupName,
  initialHeight = SUMMARY_SHEET_DEFAULT_HEIGHT,
  skipOpenAnimation = false,
  onHeightChange,
  onCancelReminder,
  onCollapse,
  onClose,
  onFeedback,
  onAskQliuyi,
  onScheduleReminder,
  onShowToast,
  onViewBlock,
  readBlockIds,
  remindersByBlockId,
  totalUnreadMessageCount,
}) {
  const dismissTimersRef = useRef(new Map());
  const dragStateRef = useRef(null);
  const filterMenuRef = useRef(null);
  const refreshTimerRef = useRef(null);
  const [filterMode, setFilterMode] = useState("all");
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const [dismissingBlockIds, setDismissingBlockIds] = useState(() => new Set());
  const [sheetHeight, setSheetHeight] = useState(initialHeight);
  const [refreshing, setRefreshing] = useState(false);
  const categoryCounts = summarySheetCategoryCounts(blocks);
  const categoryReadCounts = summarySheetCategoryReadCounts(blocks, readBlockIds);
  const categoryUnreadCounts = summarySheetCategoryUnreadCounts(categoryCounts, categoryReadCounts);
  const categoryItems = summarySheetCategoryItems(categoryCounts);
  const categoryUnreadItemByKey = new Map(
    summarySheetCategoryItems(categoryUnreadCounts).map((item) => [item.key, item]),
  );
  const readCount = blocks.reduce(
    (acc, block) => (readBlockIds?.has(block.id) ? acc + 1 : acc),
    0,
  );
  const remainingCount = Math.max(0, blocks.length - readCount);
  const someRead = readCount > 0 && !allBlocksRead;
  const visibleBlocks = filterSummarySheetBlocks(blocks, filterMode);
  const groupedBlocks = groupSummarySheetBlocksByDate(visibleBlocks);
  const emptyCopy = summaryFilterEmptyCopy(filterMode);
  const selectedFilterOption = SUMMARY_SHEET_FILTER_OPTIONS.find(
    (option) => option.id === filterMode,
  );

  useEffect(() => {
    return () => {
      for (const timer of dismissTimersRef.current.values()) {
        window.clearTimeout(timer);
      }
      dismissTimersRef.current.clear();
      if (refreshTimerRef.current) {
        window.clearTimeout(refreshTimerRef.current);
      }
      window.removeEventListener("pointermove", handleSummarySheetDragMove);
      window.removeEventListener("pointerup", handleSummarySheetDragEnd);
      window.removeEventListener("pointercancel", handleSummarySheetDragEnd);
    };
  }, []);

  useEffect(() => {
    onHeightChange?.(sheetHeight);
  }, [onHeightChange, sheetHeight]);

  useEffect(() => {
    if (collapsingToBar) {
      setSheetHeight(SUMMARY_SHEET_MIN_HEIGHT);
    }
  }, [collapsingToBar]);

  useEffect(() => {
    if (!filterMenuOpen) return undefined;

    function handlePointerDown(event) {
      if (filterMenuRef.current?.contains(event.target)) return;
      setFilterMenuOpen(false);
    }

    window.addEventListener("pointerdown", handlePointerDown);
    return () => window.removeEventListener("pointerdown", handlePointerDown);
  }, [filterMenuOpen]);

  function selectFilterMode(nextFilterMode) {
    setFilterMode(nextFilterMode);
    setFilterMenuOpen(false);
  }

  function handleFeedback(block, feedback) {
    const shouldDismiss = feedback?.value === "negative" || feedback?.value === "dismissed";

    if (!shouldDismiss) {
      onFeedback?.(block.id, feedback);
      return;
    }

    if (dismissingBlockIds.has(block.id)) return;

    setDismissingBlockIds((current) => new Set(current).add(block.id));
    const timer = window.setTimeout(() => {
      dismissTimersRef.current.delete(block.id);
      onFeedback?.(block.id, feedback);
      setDismissingBlockIds((current) => {
        const next = new Set(current);
        next.delete(block.id);
        return next;
      });
    }, SUMMARY_DISMISS_ANIMATION_MS);
    dismissTimersRef.current.set(block.id, timer);
  }

  function refreshSummarySheet(event) {
    event.stopPropagation();
    if (refreshTimerRef.current) {
      window.clearTimeout(refreshTimerRef.current);
    }

    setRefreshing(false);
    window.requestAnimationFrame(() => setRefreshing(true));
    onShowToast?.("已为您展示值得留意的最新未读速览");
    refreshTimerRef.current = window.setTimeout(() => {
      setRefreshing(false);
      refreshTimerRef.current = null;
    }, 680);
  }

  function setClampedSheetHeight(nextHeight) {
    setSheetHeight(
      Math.min(SUMMARY_SHEET_MAX_HEIGHT, Math.max(SUMMARY_SHEET_MIN_HEIGHT, nextHeight)),
    );
  }

  function handleSummarySheetDragMove(event) {
    const dragState = dragStateRef.current;
    if (!dragState || event.pointerId !== dragState.pointerId) return;

    event.preventDefault();
    const dragDelta = event.clientY - dragState.startY;
    setClampedSheetHeight(dragState.startHeight + dragDelta);
  }

  function handleSummarySheetDragEnd(event) {
    const dragState = dragStateRef.current;
    if (!dragState || event.pointerId !== dragState.pointerId) return;

    const nextHeight = Math.min(
      SUMMARY_SHEET_MAX_HEIGHT,
      Math.max(SUMMARY_SHEET_MIN_HEIGHT, dragState.startHeight + event.clientY - dragState.startY),
    );
    if (nextHeight <= SUMMARY_SHEET_COLLAPSE_SNAP_HEIGHT) {
      dragStateRef.current = null;
      setSheetHeight(SUMMARY_SHEET_MIN_HEIGHT);
      onHeightChange?.(SUMMARY_SHEET_MIN_HEIGHT);
      onCollapse?.();
      window.removeEventListener("pointermove", handleSummarySheetDragMove);
      window.removeEventListener("pointerup", handleSummarySheetDragEnd);
      window.removeEventListener("pointercancel", handleSummarySheetDragEnd);
      return;
    }

    const snapPoints = [
      SUMMARY_SHEET_DEFAULT_HEIGHT,
      SUMMARY_SHEET_MAX_HEIGHT,
    ];
    const snappedHeight = snapPoints.reduce((nearest, point) =>
      Math.abs(point - nextHeight) < Math.abs(nearest - nextHeight) ? point : nearest,
    );

    dragStateRef.current = null;
    setSheetHeight(snappedHeight);
    window.removeEventListener("pointermove", handleSummarySheetDragMove);
    window.removeEventListener("pointerup", handleSummarySheetDragEnd);
    window.removeEventListener("pointercancel", handleSummarySheetDragEnd);
  }

  function handleSummarySheetDragStart(event) {
    if (closing) return;

    event.preventDefault();
    event.stopPropagation();
    dragStateRef.current = {
      pointerId: event.pointerId,
      startHeight: sheetHeight,
      startY: event.clientY,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    window.addEventListener("pointermove", handleSummarySheetDragMove, { passive: false });
    window.addEventListener("pointerup", handleSummarySheetDragEnd);
    window.addEventListener("pointercancel", handleSummarySheetDragEnd);
  }

  return (
    <section
      className={`group-summary-sheet ${skipOpenAnimation ? "is-open-settled" : ""} ${
        closing ? "is-closing" : ""
      } ${
        collapsingToBar ? "is-collapsing-to-bar" : ""
      }`}
      aria-label={`${groupName} 未读消息总结`}
      style={{ "--summary-sheet-height": `${sheetHeight}px` }}
    >
      <button
        aria-label="拖拽调整未读速览高度"
        className="group-summary-sheet-handle"
        onPointerDown={handleSummarySheetDragStart}
        type="button"
      />
      <div className="group-summary-sheet-hero">
        <div className="group-summary-sheet-hero-card">
          <div
            className={`group-summary-sheet-hero-copy ${
              allBlocksRead ? "is-all-read" : someRead ? "is-partially-read" : ""
            }`}
          >
            <div className="group-summary-sheet-title-row">
              <div className="group-summary-sheet-title">
                {allBlocksRead ? (
                  "本次留意卡片已全部查看"
                ) : someRead ? (
                  <>
                    当前还有
                    <span className="group-summary-sheet-title-number">
                      {remainingCount}
                    </span>
                    张留意卡片待查看
                  </>
                ) : (
                  <>
                    共
                    <span className="group-summary-sheet-title-number">
                      {totalUnreadMessageCount}
                    </span>
                    条未读，已为你整理出
                    <span className="group-summary-sheet-title-number">{blocks.length}</span>
                    张留意卡片
                  </>
                )}
              </div>
            </div>
            <div className="group-summary-sheet-meta-row">
              {allBlocksRead ? (
                <div className="group-summary-sheet-subtitle">去聊聊天吧～</div>
              ) : (
                <div className="group-summary-sheet-meta">
                  {categoryItems
                    .map((item) => {
                      const readCategoryCount = categoryReadCounts[item.key] ?? 0;
                      const categoryRead = readCategoryCount >= item.count;
                      const displayItem = categoryRead
                        ? item
                        : categoryUnreadItemByKey.get(item.key) ?? item;
                      return (
                        <span
                          key={item.key}
                          className={`group-summary-sheet-meta-chip ${categoryRead ? "is-faded" : ""}`}
                          style={{
                            "--chip-color": item.style.color,
                            "--chip-tint": item.style.tint,
                          }}
                        >
                          {categoryRead ? (
                            <span className="single-unread-chip-check" aria-hidden="true">✓</span>
                          ) : (
                            <span className="single-unread-chip-dot" />
                          )}
                          {displayItem.text}
                        </span>
                      );
                    })}
                </div>
              )}
              <div className="group-summary-sheet-updated">
                <span className="group-summary-sheet-updated-time">
                  <span>更新至</span>
                  <span>{DEMO_CURRENT_DAY_MAX_TIME}</span>
                </span>
                <button
                  aria-label="刷新未读速览"
                  className={`group-summary-sheet-refresh ${refreshing ? "is-refreshing" : ""}`}
                  onClick={refreshSummarySheet}
                  type="button"
                >
                  <GroupSummaryRefreshIcon />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="single-unread-tabs group-summary-sheet-tabs" aria-label="未读消息块筛选">
        <button
          aria-selected={filterMode === "all"}
          className={`single-unread-tab ${filterMode === "all" ? "is-active" : ""}`}
          onClick={() => selectFilterMode("all")}
          role="tab"
          type="button"
        >
          全部内容
        </button>
        <div className="group-summary-sheet-filter-menu" ref={filterMenuRef}>
          <button
            aria-expanded={filterMenuOpen}
            aria-haspopup="menu"
            aria-selected={filterMode !== "all"}
            className={`single-unread-tab group-summary-sheet-filter-trigger ${
              filterMode !== "all" ? "is-active" : ""
            } ${filterMenuOpen ? "is-menu-open" : ""}`}
            onClick={() => {
              if (filterMode === "all") {
                setFilterMode("important");
              }
              setFilterMenuOpen((current) => !current);
            }}
            role="tab"
            type="button"
          >
            <span>{selectedFilterOption?.label ?? "分类查看"}</span>
            <span className="group-summary-sheet-filter-chevron" aria-hidden="true" />
          </button>
          {filterMenuOpen && (
            <div className="group-summary-sheet-filter-options" role="menu">
              {SUMMARY_SHEET_FILTER_OPTIONS.map((option) => (
                <button
                  className={`group-summary-sheet-filter-option ${
                    filterMode === option.id ? "is-selected" : ""
                  }`}
                  key={option.id}
                  onClick={() => selectFilterMode(option.id)}
                  role="menuitemradio"
                  aria-checked={filterMode === option.id}
                  style={{
                    "--chip-color": option.chip.color,
                    "--chip-tint": option.chip.tint,
                  }}
                  type="button"
                >
                  <span className="single-unread-chip-dot" />
                  {option.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="group-summary-sheet-scroll">
        <div className="single-unread-list group-summary-sheet-list">
          {visibleBlocks.length > 0 ? (
            <>
              <div className="single-unread-rail" />
              {groupedBlocks.map((group) => (
                <section className="single-unread-date-group" key={group.key}>
                  <div className="single-unread-blocks">
                    {group.blocks.map((block) => (
                      <GroupSummarySheetBlock
                        block={block}
                        cardRef={firstCardRef}
                        dismissing={dismissingBlockIds.has(block.id)}
                        isFirstSheetBlock={block.id === visibleBlocks[0]?.id}
                        isRead={readBlockIds?.has(block.id) ?? false}
                        key={block.id}
                        onCancelReminder={onCancelReminder}
                        onFeedback={handleFeedback}
                        onScheduleReminder={onScheduleReminder}
                        onView={onViewBlock}
                        reminder={remindersByBlockId[block.id]}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </>
          ) : (
            <div className="single-unread-filter-empty">
              <strong>{emptyCopy.title}</strong>
              <span>{emptyCopy.description}</span>
            </div>
          )}
          {visibleBlocks.length > 0 && (
            <div className="single-unread-end group-summary-sheet-end">
              <span className="single-unread-end-dot" />
              <span>以上是全部留意卡片</span>
            </div>
          )}
          <button className="group-summary-sheet-ask-link" onClick={onAskQliuyi} type="button">
            还有疑问？问问Q留意
          </button>
        </div>
      </div>
    </section>
  );
}

function GroupSummaryCollapsedBar({
  blocks,
  onClose,
  onExpand,
  readBlockIds,
}) {
  const categoryCounts = summarySheetCategoryCounts(blocks);
  const categoryReadCounts = summarySheetCategoryReadCounts(blocks, readBlockIds);
  const categoryUnreadCounts = summarySheetCategoryUnreadCounts(categoryCounts, categoryReadCounts);
  const categoryUnreadItemByKey = new Map(
    summarySheetCategoryItems(categoryUnreadCounts).map((item) => [item.key, item]),
  );

  const fadedCategorySet = useMemo(() => {
    const totals = { mention: 0, topic: 0, activity: 0, special: 0 };
    const reads = { mention: 0, topic: 0, activity: 0, special: 0 };
    for (const block of blocks) {
      const category = getBlockBriefingTagId(block);
      const bucket = BRIEFING_TAG_PRIORITY.includes(category) ? category : "topic";
      totals[bucket] += 1;
      if (readBlockIds?.has(block.id)) reads[bucket] += 1;
    }
    const faded = new Set();
    for (const bucket of BRIEFING_TAG_PRIORITY) {
      if (totals[bucket] > 0 && reads[bucket] >= totals[bucket]) faded.add(bucket);
    }
    return faded;
  }, [blocks, readBlockIds]);

  const totalBlocks = blocks.length;
  const readCount = blocks.reduce(
    (acc, block) => (readBlockIds?.has(block.id) ? acc + 1 : acc),
    0,
  );
  const remainingBlocks = totalBlocks - readCount;
  const allRead = totalBlocks > 0 && remainingBlocks === 0;
  const someRead = readCount > 0 && !allRead;
  const categoryItems = summarySheetCategoryItems(categoryCounts).map((item) => ({
    ...item,
    color: item.style.color,
    count: categoryUnreadItemByKey.get(item.key)?.count ?? item.count,
    label:
      item.key === "mention"
        ? "提到你"
        : item.style.label === "约局/活动"
          ? "活动"
          : item.style.label,
  }));

  return (
    <section
      aria-label="未读速览已折叠"
      className={`group-summary-collapsed-bar ${allRead ? "is-complete" : ""}`}
      onClick={onExpand}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        onExpand?.();
      }}
    >
      <div className="group-summary-collapsed-copy">
        <div className="group-summary-collapsed-title">
          {allRead ? (
            <>
              <span className="group-summary-collapsed-title-check" aria-hidden="true">✓</span>
              本次留意卡片已看完
            </>
          ) : someRead ? (
            <>
              还有
              <span className="group-summary-collapsed-title-number">{remainingBlocks}</span>
              张留意卡片待看
            </>
          ) : (
            <>
              Q留意整理出
              <span className="group-summary-collapsed-title-number">{totalBlocks}</span>
              张留意卡片
            </>
          )}
        </div>
        {!allRead && (
          <div className="group-summary-collapsed-tags">
            {categoryItems.map((item) => (
              <span
                className={`group-summary-collapsed-tag ${
                  fadedCategorySet.has(item.key) ? "is-faded" : ""
                }`}
                key={item.key}
                style={{ "--chip-color": item.color }}
              >
                {fadedCategorySet.has(item.key) ? (
                  <span className="single-unread-chip-check" aria-hidden="true">✓</span>
                ) : (
                  <span className="group-summary-collapsed-tag-dot" />
                )}
                {item.label} {item.count}
              </span>
            ))}
          </div>
        )}
      </div>
      <button
        aria-label="隐藏本次Q留意摘要"
        className="group-summary-collapsed-close"
        onClick={(event) => {
          event.stopPropagation();
          onClose?.();
        }}
        type="button"
      />
    </section>
  );
}

function TimeRail({ blocks, activeBlockId, isCondensed, isTourHighlighted, onJumpToBlock }) {
  if (blocks.length === 0) return null;

  const positions = getTimeRailPositions(blocks);

  return (
    <div
      className={`game-intern-time-rail ${isTourHighlighted ? "is-tour-highlight" : ""} ${
        isCondensed ? "is-condensed" : ""
      }`}
    >
      {blocks.map((block, index) => {
        const pct = positions[index];
        const color = inlineSummaryColor(block);
        const isImportant = isSummaryBlockQImportant(block);
        return (
          <button
            aria-label={`跳转到 ${block.timeStart} 到 ${block.timeEnd} 的消息`}
            className={`game-intern-time-rail-dot ${block.id === activeBlockId ? "is-active" : ""} ${
              block.read ? "is-read" : ""
            } ${
              isImportant ? "" : "is-muted"
            }`}
            data-summary-card-id={getSummaryCardId(block.id)}
            key={block.id}
            onClick={(event) => onJumpToBlock(block, event.currentTarget)}
            style={{ top: `${pct}%`, "--summary-color": color }}
            title={`${block.timeStart}–${block.timeEnd}`}
            type="button"
          >
            {block.read && <span className="game-intern-time-rail-check">✓</span>}
          </button>
        );
      })}
    </div>
  );
}

function formatNowTime() {
  return new Date().toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    hour12: false,
    minute: "2-digit",
  });
}

function formatTodayStamp() {
  const now = new Date();
  return `${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function resetFrameScrollLeft() {
  const viewport = document.querySelector(".qq-inner-viewport");
  if (viewport) {
    viewport.scrollLeft = 0;
  }
}

const activeScrollAnimations = new WeakMap();

function cancelContainerScrollAnimation(container) {
  const activeAnimation = container ? activeScrollAnimations.get(container) : null;
  activeAnimation?.cancel();
}

function timelineJumpEase(progress) {
  return progress < 0.5
    ? 4 * progress * progress * progress
    : 1 - Math.pow(-2 * progress + 2, 3) / 2;
}

function animateContainerScrollTop(container, top) {
  if (!container) return;

  cancelContainerScrollAnimation(container);

  const maxTop = Math.max(0, container.scrollHeight - container.clientHeight);
  const targetTop = Math.max(0, Math.min(top, maxTop));
  const startTop = container.scrollTop;
  const distance = targetTop - startTop;
  if (Math.abs(distance) <= 1) {
    container.scrollTop = targetTop;
    resetFrameScrollLeft();
    return;
  }

  const previousScrollBehavior = container.style.scrollBehavior;
  let cancelled = false;
  const duration = Math.min(
    TIMELINE_JUMP_MAX_MS,
    Math.max(TIMELINE_JUMP_MIN_MS, Math.abs(distance) * 0.32),
  );

  const controller = {
    cancel: () => {
      cancelled = true;
      container.style.scrollBehavior = previousScrollBehavior;
      resetFrameScrollLeft();
    },
  };
  activeScrollAnimations.set(container, controller);
  container.style.scrollBehavior = "auto";

  const startedAt = window.performance.now();
  const step = (now) => {
    if (cancelled) return;

    const progress = Math.min(1, (now - startedAt) / duration);
    container.scrollTop = startTop + distance * timelineJumpEase(progress);
    resetFrameScrollLeft();

    if (progress < 1) {
      window.requestAnimationFrame(step);
      return;
    }

    container.scrollTop = targetTop;
    container.style.scrollBehavior = previousScrollBehavior;
    if (activeScrollAnimations.get(container) === controller) {
      activeScrollAnimations.delete(container);
    }
    resetFrameScrollLeft();
  };

  window.requestAnimationFrame(step);
}

function getSummaryCardId(blockId) {
  return `summary-card-${blockId}`;
}

function containerScaleY(container) {
  const rect = container?.getBoundingClientRect();
  if (!rect || !container?.clientHeight) return 1;

  return rect.height / container.clientHeight || 1;
}

function scrollContainerToBottom(container, behavior = "auto") {
  if (!container) return;

  if (behavior === "auto") {
    const previousScrollBehavior = container.style.scrollBehavior;
    container.style.scrollBehavior = "auto";
    container.scrollTop = container.scrollHeight;
    container.style.scrollBehavior = previousScrollBehavior;
    resetFrameScrollLeft();
    return;
  }

  container.scrollTo({
    behavior,
    top: container.scrollHeight,
  });
  resetFrameScrollLeft();
}

function setContainerScrollTop(container, top, behavior = "auto") {
  const maxTop = Math.max(0, container.scrollHeight - container.clientHeight);
  const nextTop = Math.max(0, Math.min(top, maxTop));

  if (behavior === TIMELINE_JUMP_SCROLL) {
    animateContainerScrollTop(container, nextTop);
    return;
  }

  if (behavior === "auto") {
    const previousScrollBehavior = container.style.scrollBehavior;
    container.style.scrollBehavior = "auto";
    container.scrollTop = nextTop;
    container.style.scrollBehavior = previousScrollBehavior;
    resetFrameScrollLeft();
    return;
  }

  container.scrollTo({ behavior, top: nextTop });
  resetFrameScrollLeft();
}

function getLastMessageElement(container) {
  const messageElements = container?.querySelectorAll(".game-intern-message");
  return messageElements?.[messageElements.length - 1] ?? null;
}

function scrollLatestMessageAboveInput(container, inputBar, behavior = "auto") {
  if (!container) return;

  const latestMessage = getLastMessageElement(container);
  if (!latestMessage || !inputBar) {
    scrollContainerToBottom(container, behavior);
    return;
  }

  const inputTop = inputBar.getBoundingClientRect().top;
  const targetBottom = inputTop - 10;
  const latestBottom = latestMessage.getBoundingClientRect().bottom;
  const scaleY = containerScaleY(container);
  setContainerScrollTop(container, container.scrollTop + (latestBottom - targetBottom) / scaleY, behavior);

  if (behavior !== "auto") return;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const delta = latestMessage.getBoundingClientRect().bottom - targetBottom;
    if (Math.abs(delta) <= 0.5) break;
    setContainerScrollTop(container, container.scrollTop + delta / scaleY, "auto");
  }
}

function scrollTargetInContainer(container, target, block = "center", behavior = "smooth") {
  if (!container || !target) return;

  const containerRect = container.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  const scaleY = containerScaleY(container);
  const targetTop = (targetRect.top - containerRect.top) / scaleY + container.scrollTop;
  const targetHeight = targetRect.height / scaleY;
  const top =
    block === "start"
      ? targetTop - 8
      : block === "summary-collapsed-bar"
        ? targetTop - SUMMARY_SHEET_COLLAPSED_BAR_HEIGHT / scaleY
      : block === "end"
        ? targetTop - container.clientHeight + targetHeight + 14
        : targetTop - (container.clientHeight - targetHeight) / 2;

  const nextTop = Math.max(0, top);
  if (behavior === TIMELINE_JUMP_SCROLL) {
    animateContainerScrollTop(container, nextTop);
    return;
  }

  if (behavior === "auto") {
    const previousScrollBehavior = container.style.scrollBehavior;
    container.style.scrollBehavior = "auto";
    container.scrollTop = nextTop;
    container.style.scrollBehavior = previousScrollBehavior;
  } else {
    container.scrollTo({ behavior, top: nextTop });
  }
  resetFrameScrollLeft();
}

function scrollTargetCenterToViewportY(container, target, viewportY, behavior = "auto") {
  if (!container || !target || typeof viewportY !== "number") return;

  const containerRect = container.getBoundingClientRect();
  const scaleY = containerScaleY(container);
  const targetCenterTop = target.offsetTop + target.offsetHeight / 2;
  const targetViewportOffset = (viewportY - containerRect.top) / scaleY;

  const nextTop = Math.max(0, targetCenterTop - targetViewportOffset);
  if (behavior === TIMELINE_JUMP_SCROLL) {
    animateContainerScrollTop(container, nextTop);
    return;
  }

  if (behavior === "auto") {
    const previousScrollBehavior = container.style.scrollBehavior;
    container.style.scrollBehavior = "auto";
    container.scrollTop = nextTop;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const targetRect = target.getBoundingClientRect();
      const delta = targetRect.top + targetRect.height / 2 - viewportY;
      if (Math.abs(delta) <= 0.5) break;
      container.scrollTop += delta / scaleY;
    }
    container.style.scrollBehavior = previousScrollBehavior;
  } else {
    container.scrollTo({ behavior, top: nextTop });
  }
  resetFrameScrollLeft();
}

export default function DataDrivenGroupChat({
  activeBlockId,
  avatar,
  deferTourUntilSummaryClose = false,
  demoMode = false,
  groupId,
  messagePrefix,
  messages,
  onOpenGroupAgent,
  onCancelReminder,
  onScheduleReminder,
  onShowToast,
  onSummaryFeedback,
  remindersByBlockId = {},
  scrollToMessageId,
  summaryBlocks = [],
  summarySheetAutoOpenDelayMs = 0,
  summarySheetInitialMode,
  summarySheetInitialHeight,
  summarySheetInitiallyOpen = false,
  summarySheetAutoOpenReady = true,
  summarySheetSkipOpenAnimation = false,
  unreadSummaryBlocks = [],
  persistedReadBlockIds,
  onPersistBlockRead,
  title,
}) {
  const scrollRef = useRef(null);
  const summarySheetAutoOpenTimerRef = useRef(null);
  const summarySheetCollapseTimerRef = useRef(null);
  const summarySheetMenuSequenceTimerRef = useRef(null);
  const inputBarRef = useRef(null);
  const autoQaRequestRef = useRef(0);
  const agentQuickMenuCloseTimerRef = useRef(null);
  const suppressCollapseUntilRef = useRef(0);
  const suppressLatestScrollUntilRef = useRef(0);
  const [highlightId, setHighlightId] = useState(null);
  const [currentBlockId, setCurrentBlockId] = useState(activeBlockId);
  const [localMessages, setLocalMessages] = useState(() => getStoredGroupLocalMessages(groupId));
  const [draft, setDraft] = useState("");
  const [composition, setComposition] = useState("");
  const [keyboardUppercase, setKeyboardUppercase] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [timelineCondensed, setTimelineCondensed] = useState(false);
  const [unreadNoticeVisible, setUnreadNoticeVisible] = useState(true);
  const [newFileNoticeVisible, setNewFileNoticeVisible] = useState(true);
  const [autoQa, setAutoQa] = useState(null);
  const [summarySheetMode, setSummarySheetMode] = useState(() => {
    if (summarySheetInitialMode === "collapsed") return "collapsed";
    return summarySheetInitiallyOpen ? "expanded" : "dismissed";
  });
  const [summarySheetClosing, setSummarySheetClosing] = useState(false);
  const [summarySheetCollapsingToBar, setSummarySheetCollapsingToBar] = useState(false);
  const effectiveSummarySheetInitialHeight =
    summarySheetInitialHeight ??
    (demoMode && deferTourUntilSummaryClose
      ? SUMMARY_SHEET_MAX_HEIGHT
      : SUMMARY_SHEET_DEFAULT_HEIGHT);
  const [summarySheetHeight, setSummarySheetHeight] = useState(effectiveSummarySheetInitialHeight);
  const [readBlockIds, setReadBlockIds] = useState(() => new Set(persistedReadBlockIds ?? []));
  const [summarySheetOpenSource, setSummarySheetOpenSource] = useState(
    summarySheetInitiallyOpen ? "settled" : "auto",
  );
  const [briefingFlowActive, setBriefingFlowActive] = useState(
    summarySheetInitiallyOpen || summarySheetInitialMode !== "collapsed",
  );
  const [agentQuickMenuOpen, setAgentQuickMenuOpen] = useState(false);
  const [agentQuickMenuVisible, setAgentQuickMenuVisible] = useState(false);
  const deferredTourStepRef = useRef(null);
  const [tourStep, setTourStep] = useState(() => {
    const initialTourStep = demoMode ? null : getInitialGroupTourStep();
    if (deferTourUntilSummaryClose) {
      deferredTourStepRef.current = initialTourStep;
      return null;
    }
    return initialTourStep;
  });
  const screenRef = useRef(null);
  const summarySheetFirstCardElRef = useRef(null);
  const [summarySheetTourStep, setSummarySheetTourStep] = useState(null);
  const [summarySheetTourTargets, setSummarySheetTourTargets] = useState(null);
  const summarySheetFirstCardCallbackRef = useCallback((el) => {
    summarySheetFirstCardElRef.current = el ?? null;
  }, []);
  const visibleRemoteMessages = useMemo(() => visibleGroupMessages(messages), [messages]);
  const newestFileMessage = useMemo(
    () => visibleRemoteMessages.findLast(isGroupFileMessage) ?? null,
    [visibleRemoteMessages],
  );
  const displayMessages = useMemo(
    () =>
      localMessages.length > 0
        ? [...visibleRemoteMessages, ...localMessages]
        : visibleRemoteMessages,
    [localMessages, visibleRemoteMessages],
  );
  const autoQaFileTarget = useMemo(
    () => findAutoQaFileTarget(autoQa, displayMessages),
    [autoQa, displayMessages],
  );
  const sortedSummaryBlocks = visibleSummaryBlocksForGroup(
    summaryBlocks.filter((block) => block.groupId === groupId),
    messages,
  )
    .filter((block) => {
      const feedbackValue = feedbackValueOf(block.feedback);
      return feedbackValue !== "dismissed" && feedbackValue !== "negative" && block.feedback?.reason !== "expired";
    })
    .sort((a, b) => (a.order ?? timelineMinutes(a.timeStart)) - (b.order ?? timelineMinutes(b.timeStart)));
  const summarySheetBlocks = visibleSummaryBlocksForGroup(
    unreadSummaryBlocks.filter((block) => block.groupId === groupId),
    messages,
  )
    .filter((block) => {
      const feedbackValue = feedbackValueOf(block.feedback);
      return feedbackValue !== "dismissed" && feedbackValue !== "negative" && block.feedback?.reason !== "expired";
    })
    .sort(
      (a, b) =>
        timelineMinutes(b.timeEnd ?? b.timeStart) -
          timelineMinutes(a.timeEnd ?? a.timeStart) ||
        (b.order ?? 0) - (a.order ?? 0),
    );
  const memberCount = getGroupMemberCount(groupId);
  const cleanTitle = title.replace(/\s*[\(（][^()（）]*[\)）]\s*$/, "");
  const headerTitle = memberCount ? `${cleanTitle}（${memberCount}）` : cleanTitle;
  const totalUnreadMessageCount = visibleRemoteMessages.filter(isRecentDemoUnreadMessage).length;
  const summarySheetOpen = summarySheetBlocks.length > 0 && summarySheetMode === "expanded";
  const effectiveReadBlockIds = useMemo(() => {
    const reminders = remindersByBlockId || {};
    const completedIds = [];
    for (const reminder of Object.values(reminders)) {
      if (reminder?.status === "done" && reminder.blockId) {
        completedIds.push(reminder.blockId);
      }
    }
    if (completedIds.length === 0) return readBlockIds;
    const merged = new Set(readBlockIds);
    for (const id of completedIds) merged.add(id);
    return merged;
  }, [readBlockIds, remindersByBlockId]);
  const allBlocksRead =
    summarySheetBlocks.length > 0 &&
    summarySheetBlocks.every((block) => effectiveReadBlockIds.has(block.id));
  const summarySheetCollapsed =
    summarySheetBlocks.length > 0 && summarySheetMode === "collapsed";
  const summarySheetExpanded = summarySheetOpen && !summarySheetCollapsingToBar;
  const summarySheetVisible = summarySheetBlocks.length > 0 && (summarySheetOpen || summarySheetClosing);
  const allBlocksReadRef = useRef(allBlocksRead);
  allBlocksReadRef.current = allBlocksRead;
  const summarySheetModeRef = useRef(summarySheetMode);
  const previousSummarySheetModeRef = useRef(summarySheetMode);
  summarySheetModeRef.current = summarySheetMode;
  useEffect(() => {
    const previousMode = previousSummarySheetModeRef.current;
    previousSummarySheetModeRef.current = summarySheetMode;
    if (summarySheetMode === "dismissed" && previousMode !== "dismissed") {
      setBriefingFlowActive(false);
    }
    if (summarySheetMode === "expanded" && previousMode === "collapsed") {
      setBriefingFlowActive(true);
    }
  }, [summarySheetMode]);

  const scrollToMessage = useCallback((messageId, behavior = "smooth", block = "center") => {
    const el = document.getElementById(messageId);
    if (!el) return;
    scrollTargetInContainer(scrollRef.current, el, block, behavior);
    setHighlightId(messageId);
    setTimeout(() => setHighlightId(null), 2000);
  }, []);

  const scrollLatestAboveInput = useCallback((behavior = "auto") => {
    scrollLatestMessageAboveInput(scrollRef.current, inputBarRef.current, behavior);
  }, []);

  const jumpToNewFile = useCallback(() => {
    if (!newestFileMessage) return;

    setNewFileNoticeVisible(false);
    setKeyboardOpen(false);
    scrollToMessage(newestFileMessage.id, TIMELINE_JUMP_SCROLL);
  }, [newestFileMessage, scrollToMessage]);

  const runAutoQa = useCallback(
    async (question, historyMessages) => {
      const requestId = autoQaRequestRef.current + 1;
      autoQaRequestRef.current = requestId;

      if (!hasAutoQaQuestionKeyword(question)) {
        setAutoQa(null);
        return;
      }

      const evidence = findAutoQaEvidence({
        fallbackPrefix: messagePrefix,
        messages: historyMessages,
        question,
      });
      if (!evidence) {
        setAutoQa(null);
        return;
      }

      setAutoQa({
        id: `auto-qa-loading-${groupId}-${Date.now()}`,
        status: "loading",
      });
      const fallbackResult = createAutoQaFallbackSuggestion({
        evidence,
        question,
        threadId: groupId,
      });
      const fallbackTimer = fallbackResult
        ? window.setTimeout(() => {
            if (autoQaRequestRef.current === requestId) {
              setAutoQa(fallbackResult);
            }
          }, 2200)
        : null;

      const result = await createAutoQaSuggestion({
        fallbackPrefix: messagePrefix,
        messages: historyMessages,
        question,
        threadId: groupId,
        threadTitle: title,
        threadType: "group",
      });
      if (fallbackTimer) {
        window.clearTimeout(fallbackTimer);
      }

      if (autoQaRequestRef.current === requestId) {
        setAutoQa(result ?? fallbackResult);
      }
    },
    [groupId, messagePrefix, title],
  );

  const jumpToAutoQaSource = useCallback(() => {
    if (!autoQa?.anchorMessageId) return;

    suppressLatestScrollUntilRef.current = Date.now() + 1400;
    setKeyboardOpen(false);
    setTimelineCondensed(true);
    window.requestAnimationFrame(() => scrollToMessage(autoQa.anchorMessageId, "auto"));
    [180, 520, 900, 1280].forEach((delay) => {
      window.setTimeout(() => scrollToMessage(autoQa.anchorMessageId, "auto"), delay);
    });
  }, [autoQa, scrollToMessage]);

  const openAutoQaFile = useCallback(() => {
    if (!autoQaFileTarget?.id) return;

    suppressLatestScrollUntilRef.current = Date.now() + 1400;
    setNewFileNoticeVisible(false);
    setKeyboardOpen(false);
    setTimelineCondensed(true);
    window.requestAnimationFrame(() =>
      scrollToMessage(autoQaFileTarget.id, TIMELINE_JUMP_SCROLL),
    );
  }, [autoQaFileTarget, scrollToMessage]);

  const completeTour = useCallback((step = tourStep) => {
    markGroupTourSeen(step);
    setTourStep(null);
  }, [tourStep]);

  const clearSummarySheetMenuSequenceTimer = useCallback(() => {
    if (summarySheetMenuSequenceTimerRef.current) {
      window.clearTimeout(summarySheetMenuSequenceTimerRef.current);
      summarySheetMenuSequenceTimerRef.current = null;
    }
  }, []);

  const closeAgentQuickMenu = useCallback((options = {}) => {
    clearSummarySheetMenuSequenceTimer();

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
    }, GROUP_AGENT_MENU_CLOSE_MS);
  }, [clearSummarySheetMenuSequenceTimer]);

  const openAgentQuickMenu = useCallback(() => {
    clearSummarySheetMenuSequenceTimer();

    if (agentQuickMenuCloseTimerRef.current) {
      window.clearTimeout(agentQuickMenuCloseTimerRef.current);
      agentQuickMenuCloseTimerRef.current = null;
    }

    setAgentQuickMenuVisible(true);
    setAgentQuickMenuOpen(true);
  }, [clearSummarySheetMenuSequenceTimer]);

  const showDeferredTour = useCallback(() => {
    if (!deferredTourStepRef.current) return;
    setTourStep(deferredTourStepRef.current);
    deferredTourStepRef.current = null;
  }, []);

  const updateSummarySheetHeight = useCallback((nextHeight) => {
    setSummarySheetHeight(nextHeight);
  }, []);

  const dismissSummarySheet = useCallback(() => {
    if (summarySheetCollapseTimerRef.current) {
      window.clearTimeout(summarySheetCollapseTimerRef.current);
      summarySheetCollapseTimerRef.current = null;
    }
    const wasBarVisible = summarySheetModeRef.current === "collapsed";
    if (!wasBarVisible) {
      setSummarySheetClosing(true);
      window.setTimeout(() => {
        setSummarySheetClosing(false);
        showDeferredTour();
      }, GROUP_SUMMARY_SHEET_ICON_CLOSE_MS);
    } else {
      setSummarySheetClosing(false);
      showDeferredTour();
    }
    setSummarySheetCollapsingToBar(false);
    setSummarySheetMode("dismissed");
  }, [showDeferredTour]);

  const collapseSummarySheet = useCallback(() => {
    clearSummarySheetMenuSequenceTimer();

    if (summarySheetCollapseTimerRef.current) {
      window.clearTimeout(summarySheetCollapseTimerRef.current);
    }
    setSummarySheetClosing(false);
    setSummarySheetCollapsingToBar(true);
    setSummarySheetHeight(SUMMARY_SHEET_COLLAPSED_BAR_HEIGHT);
    summarySheetCollapseTimerRef.current = window.setTimeout(() => {
      setSummarySheetCollapsingToBar(false);
      setSummarySheetMode("collapsed");
      summarySheetCollapseTimerRef.current = null;
      showDeferredTour();
    }, SUMMARY_SHEET_COLLAPSE_SETTLE_MS);
  }, [clearSummarySheetMenuSequenceTimer, showDeferredTour]);

  const expandSummarySheet = useCallback((source = "manual") => {
    clearSummarySheetMenuSequenceTimer();

    if (summarySheetCollapseTimerRef.current) {
      window.clearTimeout(summarySheetCollapseTimerRef.current);
      summarySheetCollapseTimerRef.current = null;
    }
    setSummarySheetClosing(false);
    setSummarySheetCollapsingToBar(false);
    setSummarySheetHeight(effectiveSummarySheetInitialHeight);
    setSummarySheetOpenSource(source);
    setKeyboardOpen(false);
    setUnreadNoticeVisible(false);
    setNewFileNoticeVisible(false);
    setSummarySheetMode("expanded");
  }, [clearSummarySheetMenuSequenceTimer, effectiveSummarySheetInitialHeight]);

  const openKeyboard = useCallback(() => {
    setKeyboardOpen(true);
    if (summarySheetOpen) {
      dismissSummarySheet();
    } else {
      if (summarySheetCollapseTimerRef.current) {
        window.clearTimeout(summarySheetCollapseTimerRef.current);
        summarySheetCollapseTimerRef.current = null;
      }
      setSummarySheetCollapsingToBar(false);
      setSummarySheetMode("dismissed");
    }
    closeAgentQuickMenu();
    if (tourStep) completeTour();
  }, [closeAgentQuickMenu, completeTour, dismissSummarySheet, summarySheetOpen, tourStep]);

  const closeKeyboard = useCallback(() => {
    setKeyboardOpen(false);
  }, []);

  const handleChatAreaClick = useCallback(() => {
    if (keyboardOpen) {
      closeKeyboard();
    }
    closeAgentQuickMenu();
  }, [closeAgentQuickMenu, closeKeyboard, keyboardOpen]);

  const advanceTour = useCallback(() => {
    if (tourStep === "entry-agent") {
      setTourStep(GROUP_TOUR_INPUT_STEP);
      return;
    }

    if (tourStep === "entry-timeline") {
      setTourStep(GROUP_TOUR_INPUT_STEP);
      return;
    }

    completeTour();
  }, [completeTour, tourStep]);

  const jumpToBlock = useCallback(
    (block, dotElement) => {
      const messageId = `${messagePrefix}-${Math.min(
        block.messageRange[0],
        visibleRemoteMessages.length - 1,
      )}`;
      setCurrentBlockId(block.id);
      setUnreadNoticeVisible(false);
      if (tourStep) completeTour();
      const summaryCard = document.getElementById(getSummaryCardId(block.id));
      if (summaryCard && dotElement) {
        scrollTargetInContainer(
          scrollRef.current,
          summaryCard,
          "start",
          TIMELINE_JUMP_SCROLL,
        );
        return;
      }
      scrollToMessage(messageId, TIMELINE_JUMP_SCROLL);
    },
    [completeTour, messagePrefix, scrollToMessage, tourStep, visibleRemoteMessages.length],
  );

  const viewSummarySheetBlock = useCallback(
    (block) => {
      const maxMessageIndex = Math.max(0, visibleRemoteMessages.length - 1);
      const messageId = `${messagePrefix}-${Math.min(
        block.messageRange?.[0] ?? 0,
        maxMessageIndex,
      )}`;
      setCurrentBlockId(block.id);
      setReadBlockIds((prev) => {
        if (prev.has(block.id)) return prev;
        const next = new Set(prev);
        next.add(block.id);
        return next;
      });
      onPersistBlockRead?.(block.id);
      if (summarySheetCollapseTimerRef.current) {
        window.clearTimeout(summarySheetCollapseTimerRef.current);
        summarySheetCollapseTimerRef.current = null;
      }
      collapseSummarySheet();
      setUnreadNoticeVisible(false);
      setNewFileNoticeVisible(false);
      setKeyboardOpen(false);
      window.requestAnimationFrame(() =>
        scrollToMessage(messageId, TIMELINE_JUMP_SCROLL, "summary-collapsed-bar"),
      );
      window.setTimeout(() => {
        scrollToMessage(messageId, "auto", "summary-collapsed-bar");
      }, SUMMARY_SHEET_COLLAPSE_SETTLE_MS + 40);
    },
    [
      collapseSummarySheet,
      messagePrefix,
      onPersistBlockRead,
      scrollToMessage,
      visibleRemoteMessages.length,
    ],
  );

  const handleSummaryFeedback = useCallback(
    (blockId, feedback) => {
      onSummaryFeedback?.(blockId, feedback);
    },
    [onSummaryFeedback],
  );

  useLayoutEffect(() => {
    setCurrentBlockId(activeBlockId);
    const storedLocalMessages = getStoredGroupLocalMessages(groupId);
    const hasMineMessages = storedLocalMessages.some((message) => message.isMine);

    setLocalMessages(storedLocalMessages);
    setDraft(hasMineMessages ? "" : (GROUP_AUTO_QA_PREFILLS[groupId] ?? ""));
    setComposition("");
    setKeyboardUppercase(false);
    setKeyboardOpen(false);
    setTimelineCondensed(hasMineMessages);
    if (summarySheetCollapseTimerRef.current) {
      window.clearTimeout(summarySheetCollapseTimerRef.current);
      summarySheetCollapseTimerRef.current = null;
    }
    setSummarySheetMode("dismissed");
    setSummarySheetCollapsingToBar(false);
    setReadBlockIds(new Set(persistedReadBlockIds ?? []));
    setUnreadNoticeVisible(!hasMineMessages);
    setNewFileNoticeVisible(!hasMineMessages);
    setAutoQa(null);
    closeAgentQuickMenu({ immediate: true });
    const initialTourStep = demoMode ? null : getInitialGroupTourStep();
    if (deferTourUntilSummaryClose) {
      deferredTourStepRef.current = initialTourStep;
      setTourStep(null);
    } else {
      deferredTourStepRef.current = null;
      setTourStep(initialTourStep);
    }
  }, [activeBlockId, closeAgentQuickMenu, deferTourUntilSummaryClose, demoMode, groupId]);

  useEffect(() => {
    if (demoMode && tourStep) {
      setTourStep(null);
    }
  }, [demoMode, tourStep]);

  useEffect(() => {
    if (demoMode) {
      setSummarySheetTourStep(null);
      return undefined;
    }
    if (summarySheetExpanded && summarySheetBlocks.length > 0) {
      if (hasTourBeenSeen(GROUP_SUMMARY_SHEET_TOUR_ID)) return undefined;
      if (deferTourUntilSummaryClose && summarySheetOpenSource !== "settled") {
        return undefined;
      }
      const delay = deferTourUntilSummaryClose ? 80 : 560;
      const timer = window.setTimeout(() => {
        setSummarySheetTourStep((current) => current ?? "card");
      }, delay);
      return () => window.clearTimeout(timer);
    }
    setSummarySheetTourStep(null);
    return undefined;
  }, [
    deferTourUntilSummaryClose,
    demoMode,
    summarySheetBlocks.length,
    summarySheetExpanded,
    summarySheetOpenSource,
  ]);

  const advanceSummarySheetTour = useCallback(() => {
    setSummarySheetTourStep((current) => {
      if (current === "card") {
        const block = summarySheetFirstCardElRef.current;
        const feedbackCount = block?.querySelectorAll(".summary-feedback-button").length ?? 0;
        if (feedbackCount >= 2) return "feedback";
      }
      markTourSeen(GROUP_SUMMARY_SHEET_TOUR_ID);
      return null;
    });
  }, []);

  useLayoutEffect(() => {
    if (!summarySheetTourStep) {
      setSummarySheetTourTargets(null);
      return undefined;
    }

    function computeTargets() {
      const screen = screenRef.current;
      const block = summarySheetFirstCardElRef.current;
      if (!screen || !block) return;

      const screenRect = screen.getBoundingClientRect();
      const scaleX = screenRect.width / (screen.offsetWidth || 1) || 1;
      const scaleY = screenRect.height / (screen.offsetHeight || 1) || 1;

      const cardEl = block.querySelector(".single-unread-card") ?? block;
      const cardRect = cardEl.getBoundingClientRect();
      const reminderBtn = block.querySelector(".summary-reminder-button");
      const viewBtn = block.querySelector(".single-unread-view-button");
      const feedbackButtons = block.querySelectorAll(".summary-feedback-button");

      let actionGapClientX;
      if (reminderBtn && viewBtn) {
        const reminderRect = reminderBtn.getBoundingClientRect();
        const viewRect = viewBtn.getBoundingClientRect();
        actionGapClientX = (reminderRect.right + viewRect.left) / 2;
      } else {
        actionGapClientX = cardRect.left + cardRect.width / 2;
      }

      const card = {
        left: (cardRect.left - screenRect.left) / scaleX,
        top: (cardRect.top - screenRect.top) / scaleY,
        width: cardRect.width / scaleX,
        height: cardRect.height / scaleY,
        arrowX: (actionGapClientX - screenRect.left) / scaleX,
      };

      let feedback = null;
      if (feedbackButtons.length >= 2) {
        const firstRect = feedbackButtons[0].getBoundingClientRect();
        const lastRect = feedbackButtons[feedbackButtons.length - 1].getBoundingClientRect();
        const fbLeft = Math.min(firstRect.left, lastRect.left);
        const fbRight = Math.max(firstRect.right, lastRect.right);
        const fbTop = Math.min(firstRect.top, lastRect.top);
        const fbBottom = Math.max(firstRect.bottom, lastRect.bottom);
        const fbCenterX = (firstRect.left + firstRect.right + lastRect.left + lastRect.right) / 4;
        feedback = {
          left: (fbLeft - screenRect.left) / scaleX,
          top: (fbTop - screenRect.top) / scaleY,
          width: (fbRight - fbLeft) / scaleX,
          height: (fbBottom - fbTop) / scaleY,
          arrowX: (fbCenterX - screenRect.left) / scaleX,
        };
      }

      setSummarySheetTourTargets({ card, feedback });
    }

    computeTargets();
    const raf = window.requestAnimationFrame(computeTargets);
    window.addEventListener("resize", computeTargets);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", computeTargets);
    };
  }, [summarySheetBlocks.length, summarySheetTourStep]);

  useEffect(() => {
    if (summarySheetMode !== "collapsed") return undefined;
    if (summarySheetCollapsingToBar) return undefined;
    if (!allBlocksRead) return undefined;
    const t = window.setTimeout(() => {
      dismissSummarySheet();
    }, 1500);
    return () => window.clearTimeout(t);
  }, [allBlocksRead, dismissSummarySheet, summarySheetCollapsingToBar, summarySheetMode]);

  useEffect(() => {
    if (summarySheetInitialMode === "collapsed" && summarySheetBlocks.length > 0) {
      if (summarySheetAutoOpenTimerRef.current) {
        window.clearTimeout(summarySheetAutoOpenTimerRef.current);
        summarySheetAutoOpenTimerRef.current = null;
      }
      setSummarySheetClosing(false);
      setSummarySheetCollapsingToBar(false);
      setSummarySheetHeight(SUMMARY_SHEET_COLLAPSED_BAR_HEIGHT);
      setSummarySheetOpenSource("collapsed-return");
      setSummarySheetMode("collapsed");
      return undefined;
    }

    if (summarySheetInitiallyOpen && summarySheetBlocks.length > 0) {
      if (summarySheetAutoOpenTimerRef.current) {
        window.clearTimeout(summarySheetAutoOpenTimerRef.current);
        summarySheetAutoOpenTimerRef.current = null;
      }
      setSummarySheetClosing(false);
      setSummarySheetCollapsingToBar(false);
      setSummarySheetHeight(effectiveSummarySheetInitialHeight);
      setSummarySheetOpenSource("settled");
      setSummarySheetMode("expanded");
      return undefined;
    }

    if (summarySheetAutoOpenTimerRef.current) {
      window.clearTimeout(summarySheetAutoOpenTimerRef.current);
      summarySheetAutoOpenTimerRef.current = null;
    }

    if (!summarySheetAutoOpenReady || summarySheetBlocks.length === 0) return undefined;

    summarySheetAutoOpenTimerRef.current = window.setTimeout(() => {
      setSummarySheetClosing(false);
      setSummarySheetCollapsingToBar(false);
      setSummarySheetHeight(effectiveSummarySheetInitialHeight);
      setSummarySheetOpenSource("auto");
      setSummarySheetMode("expanded");
      summarySheetAutoOpenTimerRef.current = null;
    }, summarySheetAutoOpenDelayMs);

    return () => {
      if (summarySheetAutoOpenTimerRef.current) {
        window.clearTimeout(summarySheetAutoOpenTimerRef.current);
        summarySheetAutoOpenTimerRef.current = null;
      }
    };
  }, [
    groupId,
    summarySheetAutoOpenDelayMs,
    summarySheetAutoOpenReady,
    summarySheetBlocks.length,
    effectiveSummarySheetInitialHeight,
    summarySheetInitialMode,
    summarySheetInitiallyOpen,
  ]);

  useEffect(
    () => () => {
      if (summarySheetAutoOpenTimerRef.current) {
        window.clearTimeout(summarySheetAutoOpenTimerRef.current);
      }
      if (summarySheetCollapseTimerRef.current) {
        window.clearTimeout(summarySheetCollapseTimerRef.current);
      }
      if (summarySheetMenuSequenceTimerRef.current) {
        window.clearTimeout(summarySheetMenuSequenceTimerRef.current);
      }
      if (agentQuickMenuCloseTimerRef.current) {
        window.clearTimeout(agentQuickMenuCloseTimerRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    if (!keyboardOpen) {
      setKeyboardUppercase(false);
    }
  }, [keyboardOpen]);

  useEffect(() => {
    if (!keyboardOpen || typeof window === "undefined") return undefined;

    const frame = window.requestAnimationFrame(() => {
      scrollLatestAboveInput("smooth");
    });
    const timers = [120, 320, 460].map((delay) =>
      window.setTimeout(() => scrollLatestAboveInput("auto"), delay),
    );

    return () => {
      window.cancelAnimationFrame(frame);
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [keyboardOpen, displayMessages.length, scrollLatestAboveInput]);

  useEffect(() => {
    const timers = [];
    const scrollToLatest = () => {
      if (!scrollToMessageId && Date.now() < suppressLatestScrollUntilRef.current) return;
      if (keyboardOpen) {
        scrollLatestAboveInput("auto");
        return;
      }

      scrollContainerToBottom(scrollRef.current, "auto");
    };

    timers.push(setTimeout(() => {
      if (scrollToMessageId) {
        scrollToMessage(scrollToMessageId, "auto", "start");
        if (activeBlockId) {
          setCurrentBlockId(activeBlockId);
        }
        return;
      }

      scrollToLatest();
      timers.push(setTimeout(scrollToLatest, 250));
      timers.push(setTimeout(scrollToLatest, 700));
    }, 0));

    return () => timers.forEach(clearTimeout);
  }, [
    activeBlockId,
    displayMessages,
    keyboardOpen,
    scrollLatestAboveInput,
    scrollToMessage,
    scrollToMessageId,
  ]);

  const jumpToOldestUnread = useCallback(() => {
    setUnreadNoticeVisible(false);
    setNewFileNoticeVisible(false);
    scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleChatScroll = useCallback(() => {
    if (agentQuickMenuOpen) {
      closeAgentQuickMenu();
    }
    if (!keyboardOpen || !timelineCondensed) return;
    if (Date.now() < suppressCollapseUntilRef.current) return;
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (distanceFromBottom > 230) {
      setKeyboardOpen(false);
      if (!localMessages.some((message) => message.isMine)) {
        setTimelineCondensed(false);
      }
    }
  }, [agentQuickMenuOpen, closeAgentQuickMenu, keyboardOpen, localMessages, timelineCondensed]);

  const handleSendMessage = useCallback(
    (event) => {
      event.preventDefault();
      const text = `${draft}${composition ? getPinyinCandidates(composition)[0] : ""}`.trim();
      if (!text) return;
      const historyMessages = visibleRemoteMessages;

      const localMessage = {
        date: visibleRemoteMessages[0]?.date ? formatTodayStamp() : undefined,
        id: `${messagePrefix}-mine-${Date.now()}`,
        isMine: true,
        sender: "我",
        text,
        time: formatNowTime(),
        type: "text",
      };

      setLocalMessages((current) => {
        const nextMessages = [...current, localMessage];
        setStoredGroupLocalMessages(groupId, nextMessages);
        return nextMessages;
      });
      setTimelineCondensed(true);
      setUnreadNoticeVisible(false);
      setNewFileNoticeVisible(false);
      suppressCollapseUntilRef.current = Date.now() + 900;
      if (tourStep) {
        completeTour();
      }
      setDraft("");
      setComposition("");
      void runAutoQa(text, historyMessages);
      window.requestAnimationFrame(() => scrollLatestAboveInput("smooth"));
      [100, 320].forEach((delay) => {
        window.setTimeout(() => scrollLatestAboveInput("auto"), delay);
      });
    },
    [
      completeTour,
      composition,
      draft,
      groupId,
      localMessages,
      messagePrefix,
      runAutoQa,
      scrollLatestAboveInput,
      tourStep,
      visibleRemoteMessages,
    ],
  );

  const handleVirtualKeyPress = useCallback((key) => {
    openKeyboard();
    setComposition((current) => `${current}${key.toLowerCase()}`);
  }, [openKeyboard]);

  const handleShiftPress = useCallback(() => {
    openKeyboard();
    setKeyboardUppercase((current) => !current);
  }, [openKeyboard]);

  const commitText = useCallback((text) => {
    setDraft((current) => `${current}${text}`);
    setComposition("");
  }, []);

  const handleCandidateSelect = useCallback(
    (candidate) => {
      commitText(candidate);
    },
    [commitText],
  );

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

  const handleAgentClick = useCallback(() => {
    if (tourStep) {
      advanceTour();
      return;
    }

    if (summarySheetExpanded) {
      closeAgentQuickMenu({ immediate: true });
      collapseSummarySheet();
      summarySheetMenuSequenceTimerRef.current = window.setTimeout(() => {
        openAgentQuickMenu();
        summarySheetMenuSequenceTimerRef.current = null;
      }, SUMMARY_SHEET_COLLAPSE_SETTLE_MS);
      return;
    }

    if (summarySheetCollapsingToBar) {
      return;
    }

    if (agentQuickMenuOpen) {
      closeAgentQuickMenu();
      return;
    }

    if (summarySheetCollapsed) {
      openAgentQuickMenu();
      return;
    }

    openAgentQuickMenu();
  }, [
    advanceTour,
    agentQuickMenuOpen,
    collapseSummarySheet,
    closeAgentQuickMenu,
    openAgentQuickMenu,
    summarySheetCollapsed,
    summarySheetCollapsingToBar,
    summarySheetExpanded,
    tourStep,
  ]);

  const handleCollapsedSummaryExpand = useCallback(() => {
    if (agentQuickMenuOpen || agentQuickMenuVisible) {
      closeAgentQuickMenu();
      summarySheetMenuSequenceTimerRef.current = window.setTimeout(() => {
        expandSummarySheet("manual");
        summarySheetMenuSequenceTimerRef.current = null;
      }, GROUP_AGENT_MENU_CLOSE_MS);
      return;
    }

    expandSummarySheet("manual");
  }, [
    agentQuickMenuOpen,
    agentQuickMenuVisible,
    closeAgentQuickMenu,
    expandSummarySheet,
  ]);

  const handleAgentAction = useCallback(
    (action) => {
      if (action.id === "unread") {
        closeAgentQuickMenu({ immediate: true });
        expandSummarySheet("manual");
        return;
      }

      closeAgentQuickMenu();
      onOpenGroupAgent?.(groupId, {
        actionId: action.id,
        prompt: action.prompt,
      });
    },
    [closeAgentQuickMenu, expandSummarySheet, groupId, onOpenGroupAgent],
  );
  const openGroupAskFromSummarySheet = useCallback(() => {
    onOpenGroupAgent?.(groupId, { actionId: "ask" });
  }, [groupId, onOpenGroupAgent]);
  const visibleTourStep = summarySheetOpen || demoMode ? null : tourStep;

  return (
    <div className="game-intern-root" data-name={title}>
      <div className="game-intern-phone">
        <div
          className={`game-intern-screen ${keyboardOpen ? "is-keyboard-open" : ""} ${
            visibleTourStep ? "is-tour-active" : ""
          } ${
            visibleTourStep === GROUP_TOUR_INPUT_STEP ? "is-tour-input-highlight" : ""
          } ${
            summarySheetExpanded ? "is-summary-sheet-open" : ""
          } ${
            summarySheetCollapsed ? "is-summary-sheet-collapsed" : ""
          }`}
          ref={screenRef}
        >
          <header className="game-intern-header">
            <div className="game-intern-header-main">
              <img alt="" className="game-intern-back-icon" src={imgIcon} />
              <div className="game-intern-title-block">
                <div className="game-intern-title">{headerTitle}</div>
              </div>
            </div>
            <div className="game-intern-header-actions">
              <button
                aria-expanded={
                  agentQuickMenuOpen ||
                  agentQuickMenuVisible ||
                  summarySheetExpanded ||
                  summarySheetCollapsingToBar ||
                  summarySheetCollapsed
                }
                aria-label={
                  summarySheetExpanded
                    ? "收起未读速览"
                    : summarySheetCollapsed
                      ? "展开未读速览"
                    : agentQuickMenuOpen
                      ? "关闭 Q留意快捷入口"
                      : "打开 Q留意快捷入口"
                }
                className={`chat-q-liuyi-entry is-radar-entry ${
                  visibleTourStep === "entry-agent" ? "is-tour-highlight" : ""
                } ${
                  agentQuickMenuOpen ? "is-menu-open" : ""
                } ${
                  agentQuickMenuVisible && !agentQuickMenuOpen ? "is-menu-closing" : ""
                } ${
                  summarySheetExpanded && !summarySheetSkipOpenAnimation
                    ? "is-summary-sheet-icon-open"
                    : ""
                } ${
                  summarySheetClosing || summarySheetCollapsingToBar
                    ? "is-summary-sheet-icon-closing"
                    : ""
                }`}
                onClick={(event) => {
                  event.stopPropagation();
                  handleAgentClick();
                }}
                type="button"
              >
                <ChatQLiuyiRadarIcon />
              </button>
              <img alt="" className="game-intern-menu-icon" src={imgIcon1} />
            </div>
          </header>

          {summarySheetVisible && (
            <GroupUnreadSummarySheet
              allBlocksRead={allBlocksRead}
              blocks={summarySheetBlocks}
              closing={summarySheetClosing}
              collapsingToBar={summarySheetCollapsingToBar}
              firstCardRef={summarySheetFirstCardCallbackRef}
              groupName={cleanTitle}
              initialHeight={effectiveSummarySheetInitialHeight}
              key={summarySheetOpenSource}
              skipOpenAnimation={summarySheetOpenSource !== "manual" && summarySheetSkipOpenAnimation}
              onHeightChange={updateSummarySheetHeight}
              onAskQliuyi={openGroupAskFromSummarySheet}
              onCancelReminder={onCancelReminder}
              onCollapse={collapseSummarySheet}
              onClose={dismissSummarySheet}
              onFeedback={handleSummaryFeedback}
              onScheduleReminder={onScheduleReminder}
              onShowToast={onShowToast}
              onViewBlock={viewSummarySheetBlock}
              readBlockIds={effectiveReadBlockIds}
              remindersByBlockId={remindersByBlockId}
              totalUnreadMessageCount={totalUnreadMessageCount}
            />
          )}

          {summarySheetCollapsed && (
            <GroupSummaryCollapsedBar
              blocks={summarySheetBlocks}
              readBlockIds={effectiveReadBlockIds}
              onClose={() => {
                setSummarySheetMode("dismissed");
                setSummarySheetCollapsingToBar(false);
                showDeferredTour();
                onShowToast?.(
                  "已隐藏本次Q留意摘要，可在“未读速览”重新打开",
                  {
                    label: "撤销",
                    onClick: () => {
                      setSummarySheetCollapsingToBar(false);
                      setSummarySheetClosing(false);
                      setSummarySheetMode("collapsed");
                    },
                  },
                );
              }}
              onExpand={handleCollapsedSummaryExpand}
            />
          )}

          {summarySheetExpanded && (
            <button
              aria-label="收起未读速览"
              className="group-summary-sheet-dismiss-layer"
              onClick={collapseSummarySheet}
              style={{ "--summary-sheet-height": `${summarySheetHeight}px` }}
              type="button"
            />
          )}

          <main
            className={`game-intern-chat-scroll ${
              agentQuickMenuOpen ? "is-agent-menu-blurred" : ""
            } ${
              summarySheetExpanded ? "is-summary-sheet-blurred" : ""
            } ${
              briefingFlowActive && summarySheetBlocks.length > 0
                ? "is-reserving-capsule"
                : ""
            }`}
            onClick={keyboardOpen || agentQuickMenuVisible ? handleChatAreaClick : undefined}
            onScroll={handleChatScroll}
            ref={scrollRef}
          >
            {displayMessages.map((message, index) => {
              return (
                <div key={message.id}>
                  <ChatMessage
                    avatar={getGroupSenderAvatar(groupId, message.sender, avatar)}
                    index={index}
                    isHighlighted={message.id === highlightId}
                    message={message}
                    messages={displayMessages}
                  />
                </div>
              );
            })}
          </main>

          {autoQa && (
            <AutoQaPopover
              answer={autoQa.answer}
              isHeaderAnchored
              isLoading={autoQa.status === "loading"}
              isCondensed={timelineCondensed}
              onDismiss={() => setAutoQa(null)}
              onOpenFile={autoQaFileTarget ? openAutoQaFile : undefined}
              onJump={jumpToAutoQaSource}
            />
          )}

          {agentQuickMenuVisible && !visibleTourStep && (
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
                className={`group-agent-action-menu has-special-action ${
                  agentQuickMenuOpen ? "is-open" : "is-closing"
                } ${
                  timelineCondensed ? "is-condensed" : ""
                } ${
                  autoQa ? "is-auto-qa-active" : ""
                }`}
                onClick={(event) => event.stopPropagation()}
                role="menu"
              >
                {GROUP_AGENT_ACTIONS.map((action) => (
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
                        <GroupActionHeartIcon />
                      ) : action.iconType === "unread" ? (
                        <GroupActionUnreadIcon />
                      ) : (
                        <img alt="" src={action.icon} />
                      )}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}

          <footer
            className={`game-intern-input-bar ${
              summarySheetExpanded ? "is-summary-sheet-blurred" : ""
            }`}
            ref={inputBarRef}
          >
            <form
              className="game-intern-input-form"
              onClick={openKeyboard}
              onSubmit={handleSendMessage}
            >
              <input
                className="game-intern-input-field"
                onClick={openKeyboard}
                onChange={(event) => {
                  setDraft(event.target.value);
                  setComposition("");
                }}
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

          {visibleTourStep && (
            <>
              <button
                aria-label="继续 QQAgent 引导"
                className={`group-agent-tour-mask ${
                  visibleTourStep === "entry-agent" ? "is-entry-agent" : ""
                }`}
                onClick={advanceTour}
                type="button"
              />
              {visibleTourStep === "entry-agent" && (
                <>
                  <button
                    aria-label="继续 Q留意引导"
                    className="chat-q-liuyi-tour-entry"
                    onClick={advanceTour}
                    type="button"
                  >
                    <img alt="" src={imgQLiuyiSpark} />
                  </button>
                  <div className="group-agent-tip chat-q-liuyi-tip">
                    我可以帮你按话题整理聊天内容, 提炼重要代办，你也可以告诉我感兴趣的内容，让我为你特别留意哦
                  </div>
                </>
              )}
              {visibleTourStep === GROUP_TOUR_INPUT_STEP && (
                <div className="group-agent-tour-bubble group-agent-tour-bubble-input">
                  发送这个问题试试看！我会自动读懂聊天内容，帮你找到相关消息来源。
                </div>
              )}
            </>
          )}

          {summarySheetTourStep && summarySheetTourTargets && (() => {
            const target =
              summarySheetTourStep === "card"
                ? summarySheetTourTargets.card
                : summarySheetTourTargets.feedback;
            if (!target) return null;
            const isBelow = summarySheetTourStep === "card";
            const bubbleText =
              summarySheetTourStep === "card"
                ? "值得留意的内容会被分类整理成留意卡片，点击即可直接定位到原文消息。你也可以点击“稍后提醒”，让我等等再提醒你不想遗漏的重要消息哦～"
                : "觉得这张卡片整理得怎么样？记得告诉我你的想法，让我越来越懂你～";
            const bubbleWidth = 262;
            const safety = 12;
            const screenWidth = 375;
            const bubbleLeft = Math.max(
              safety,
              Math.min(
                screenWidth - bubbleWidth - safety,
                target.arrowX - bubbleWidth / 2,
              ),
            );
            const arrowLeft = target.arrowX - bubbleLeft;
            const bubbleTop = isBelow
              ? target.top + target.height + 14
              : target.top - 14;
            const cutoutPadding = isBelow ? 6 : 4;
            const cutoutRadius = isBelow ? 16 : 12;
            return (
              <>
                <button
                  aria-label="继续了解留意卡片"
                  className="group-summary-sheet-tour-catcher"
                  onClick={advanceSummarySheetTour}
                  type="button"
                />
                <span
                  aria-hidden="true"
                  className="group-summary-sheet-tour-mask-cutout"
                  style={{
                    "--target-height": `${target.height}px`,
                    "--target-left": `${target.left}px`,
                    "--target-top": `${target.top}px`,
                    "--target-width": `${target.width}px`,
                    "--target-padding": `${cutoutPadding}px`,
                    "--target-radius": `${cutoutRadius}px`,
                  }}
                />
                <div
                  className={`group-summary-sheet-tour-bubble${isBelow ? " is-below" : " is-above"}`}
                  style={{
                    "--tour-bubble-left": `${bubbleLeft}px`,
                    "--tour-bubble-top": `${bubbleTop}px`,
                    "--tour-arrow-left": `${arrowLeft}px`,
                  }}
                >
                  {bubbleText}
                </div>
              </>
            );
          })()}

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
                    onClick={handleShiftPress}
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
        </div>
      </div>
    </div>
  );
}
