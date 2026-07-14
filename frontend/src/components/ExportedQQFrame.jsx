import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AgentChatScreen from "./AgentChatScreen";
import { isDemoModeEnabled } from "./demoModeState";
import GroupSummaryTimeline from "./GroupSummaryTimeline";
import QLiuyiMemberBenefitsScreen from "./QLiuyiMemberBenefitsScreen";
import QLiuyiPrivacyGuideScreen, {
  QLiuyiPrivacyGuideContent,
} from "./QLiuyiPrivacyGuideScreen";
import QLiuyiSettingsScreen from "./QLiuyiSettingsScreen";
import QzoneDynamicsScreen from "./QzoneDynamicsScreen";
import RadarBriefScreen, {
  getAvatarInfo,
  sourceSummaryForBlock,
} from "./RadarBriefScreen";
import {
  HOME_BRIEFING_TOUR_ID,
  hasTourBeenSeen,
  markTourSeen,
} from "./tourSeenState";
import FigmaGroupClose from "./figma-pages/FigmaGroupClose";
import FigmaGroupContest from "./figma-pages/FigmaGroupContest";
import FigmaGroupGame from "./figma-pages/FigmaGroupGame";
import FigmaGroupHobby from "./figma-pages/FigmaGroupHobby";
import FigmaGroupIntern from "./figma-pages/FigmaGroupIntern";
import FigmaPrivateFriend from "./figma-pages/FigmaPrivateFriend";
import FigmaPrivatePinned from "./figma-pages/FigmaPrivatePinned";
import { getGroupChatTitle } from "../data/groupChatContext";
import { recentChatThreads } from "../data/chatRecords";
import { contestMessages } from "../data/contestChat";
import { dormMessages } from "../data/dormChat";
import { gameInternMessages } from "../data/gameInternChat";
import { hobbyMessages } from "../data/hobbyChat";
import { nightGameMessages } from "../data/nightGameChat";
import { demoSummaryBlocks, getRecentSixHourUnreadBlocks } from "../data/summaryBlocks";
import {
  isGroupFileMessage,
  visibleGroupMessages,
  visibleSummaryBlocks,
} from "../data/groupVisibility";
import {
  applySummaryFeedback,
  BRIEFING_TAG_PRIORITY,
  getBlockBriefingTagId,
  prepareSummaryBlocksForDisplay,
  SUMMARY_IMPORTANCE_VERSION,
} from "../engine/summaryEngine";
import {
  feedbackToastText,
  isSameFeedback,
  normalizeFeedbackRecord,
} from "../engine/summaryFeedbackOptions";
import {
  buildReminderFromBlock,
  formatReminderTime,
  isReminderDue,
  loadStoredReminders,
  remindAtForPreset,
  storeReminders,
} from "../engine/reminderEngine";
import {
  filterSummaryBlocksBySettings,
  loadQLiuyiSettings,
  storeQLiuyiSettings,
} from "../engine/qLiuyiSettings";
import { applySpecialAttentionRules } from "../engine/specialAttentionEngine";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8787";
const CHAT_PANEL_TRANSITION_MS = 420;
const HOME_GROUP_SUMMARY_SHEET_DELAY_MS = CHAT_PANEL_TRANSITION_MS + 40;
const DEMO_RADAR_SUMMARY_SHEET_HEIGHT = 710;
const STARTUP_DEMO_DURATION_MS = 10000;
const STARTUP_DEMO_HOLD_MS = 260;
const STARTUP_DEMO_TICK_MS = 48;
const STARTUP_DEMO_CLOCK_START_MINUTES = 14 * 60;
const STARTUP_DEMO_CLOCK_END_MINUTES = 22 * 60 + 35;
const SUMMARY_FEEDBACK_STORAGE_KEY = `qq-agent-summary-feedback-${SUMMARY_IMPORTANCE_VERSION}`;
const SUMMARY_FEEDBACK_TOAST_MS = 1500;
const REMINDER_CHECK_INTERVAL_MS = 1000;
const HOME_FEATURE_INTRO_STORAGE_KEY = "qq-agent-home-feature-intro-complete-v1";
const HOME_FEATURE_CELEBRATION_STORAGE_KEY = "qq-agent-home-feature-celebration-seen-v1";
const HOME_BRIEFING_TOUR_TEXT =
  "我会为你智能整理开屏简报，按会话带你回顾值得留意的消息。点击卡片查看完整简报哦～";
const HOME_BRIEFING_UPDATED_AT = "22:41";
const HOME_BRIEFING_ENTRY_OFFSET = 132;
const HOME_BRIEFING_INITIAL_LINE_IDS = [
  "group-intern__05-26-evening-tests-and-files",
  "group-contest__05-26-deadline-guide-burst",
  "group-game__05-26-1706-mentioned-valorant",
];
const HOME_BRIEFING_INITIAL_UNREAD_COUNT = 433;
const HOME_BRIEFING_INITIAL_MENTION_COUNT = 5;
const HOME_BRIEFING_INITIAL_SPECIAL_COUNT = 1;
const HOME_BRIEFING_SUMMARY_OVERRIDES = {
  "group-game__05-26-1706-mentioned-valorant": "小北两次@你瓦罗兰特开黑",
};
const HOME_PHONE_STAGE_LEFT = 12;
const HOME_CHAT_LIST_STAGE_TOP = 156;
const RADAR_BRIEF_SUMMARY_SHEET_DELAY_MS = 300;
const RADAR_BRIEF_SUMMARY_SHEET_DROP_MS = 400;
const GROUP_MESSAGES_BY_ID = {
  "group-close": dormMessages,
  "group-contest": contestMessages,
  "group-game": nightGameMessages,
  "group-hobby": hobbyMessages,
  "group-intern": gameInternMessages,
};

const DEMO_SUMMARY_BLOCKS_BY_ID = new Map(
  demoSummaryBlocks.map((block) => [block.id, block]),
);

function restoreLocalLongSummary(block) {
  const localBlock = DEMO_SUMMARY_BLOCKS_BY_ID.get(block.id);
  const localFullSummary = localBlock?.fullSummary ?? localBlock?.summary;
  if (!localBlock && !localFullSummary) return block;

  return {
    ...block,
    qCategory: localBlock?.qCategory ?? block.qCategory,
    qImportance: localBlock?.qImportance ?? block.qImportance,
    qLiuyiImportance: localBlock?.qLiuyiImportance ?? block.qLiuyiImportance,
    qRadarImportance: localBlock?.qRadarImportance ?? block.qRadarImportance,
    qSelected: localBlock?.qSelected ?? block.qSelected,
    qLiuyiSelected: localBlock?.qLiuyiSelected ?? block.qLiuyiSelected,
    qRadarSelected: localBlock?.qRadarSelected ?? block.qRadarSelected,
    includeInQLiuyi: localBlock?.includeInQLiuyi ?? block.includeInQLiuyi,
    includeInQRadar: localBlock?.includeInQRadar ?? block.includeInQRadar,
    fullSummary:
      localFullSummary && (block.fullSummary ?? "").length < localFullSummary.length
        ? localFullSummary
        : block.fullSummary,
  };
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

function prepareVisibleSummaryBlocks(blocks) {
  return visibleSummaryBlocks(
    prepareSummaryBlocksForDisplay(blocks.map(restoreLocalLongSummary)),
    GROUP_MESSAGES_BY_ID,
  );
}

function initialScreenFromHash() {
  if (typeof window === "undefined") return null;

  const hash = window.location.hash.slice(1);
  if (!CHAT_SCREEN_COMPONENTS[hash]) return null;

  if (hash === "group-summary-timeline") {
    return { id: hash, groupId: "group-intern" };
  }

  return { id: hash };
}

function loadStoredSummaryFeedback() {
  if (typeof window === "undefined") return {};

  try {
    const rawValue = window.localStorage.getItem(SUMMARY_FEEDBACK_STORAGE_KEY);
    if (!rawValue) return {};
    const parsedValue = JSON.parse(rawValue);
    if (!parsedValue || typeof parsedValue !== "object") return {};

    return Object.fromEntries(
      Object.entries(parsedValue)
        .map(([blockId, feedback]) => [blockId, normalizeFeedbackRecord(feedback)])
        .filter(([, feedback]) => feedback),
    );
  } catch {
    return {};
  }
}

function storeSummaryFeedback(feedbackByBlockId) {
  if (typeof window === "undefined") return;

  try {
    if (Object.keys(feedbackByBlockId).length === 0) {
      window.localStorage.removeItem(SUMMARY_FEEDBACK_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(
      SUMMARY_FEEDBACK_STORAGE_KEY,
      JSON.stringify(feedbackByBlockId),
    );
  } catch {
    // Ignore storage failures; the in-memory preference still drives this session.
  }
}

function hasCompletedHomeFeatureIntro() {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(HOME_FEATURE_INTRO_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function storeHomeFeatureIntroComplete() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(HOME_FEATURE_INTRO_STORAGE_KEY, "true");
  } catch {
    // Non-critical onboarding state.
  }
}

function hasSeenHomeFeatureCelebration() {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(HOME_FEATURE_CELEBRATION_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function storeHomeFeatureCelebrationSeen() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(HOME_FEATURE_CELEBRATION_STORAGE_KEY, "true");
  } catch {
    // Decorative onboarding state.
  }
}

function ReminderToast({ reminder, onDismiss, onDone, onSnooze, onView }) {
  if (!reminder) return null;

  return (
    <div className="q-reminder-toast">
      <div className="q-reminder-toast-icon">⏰</div>
      <div className="q-reminder-toast-main">
        <div className="q-reminder-toast-title">Q留意提醒你</div>
        <div className="q-reminder-toast-text">
          {reminder.groupName}：{reminder.title}
        </div>
      </div>
      <div className="q-reminder-toast-actions">
        <button onClick={onView} type="button">查看原消息</button>
        <button onClick={onSnooze} type="button">10分钟后</button>
        <button onClick={onDone} type="button">已处理</button>
      </div>
      <button
        aria-label="关闭提醒"
        className="q-reminder-toast-close"
        onClick={onDismiss}
        type="button"
      >
        ×
      </button>
    </div>
  );
}

const imgImageAvatar = "/figma-assets/412271bd7600c4826a6bc9bee40a6fddc7e73b5f.png";
const img1 = "/figma-assets/ee047123a0fdb467f8ca4e1558d20776182257fa.png";
const img2 = "/figma-assets/dbcc2b1294bdf9219ae45369e6fb63f432d19907.png";
const img3 = "/figma-assets/5d8135c4897ff26cf1366325582f7dfc2df3d7de.png";
const img4 = "/figma-assets/542c144c49cb8b2f7b3bd1fc81a7fdbffcb2dae6.png";
const img5 = "/figma-assets/d82016c610f7e6398cb7be655f6a965de2212d3e.png";
const img6 = "/figma-assets/09ab1941366ab22a7cb0161a1bd4a706c24db417.png";
const img7 = "/figma-assets/ba9a49f3f254a21e4ddfc95412f3eb570946c1f4.png";
const img8 = "/figma-assets/a6ba91d9e1ca3c49f4c450662cd3bb64eb4c633b.png";
const img = "/figma-assets/8d5e4ff1348c6d742601234c618875ee1cf2d181.svg";
const imgIcon = "/figma-assets/0d2b4021d54747b7abee87d6e82898535626a422.svg";
const imgIcon1 = "/figma-assets/78fed31620823ed080795140927e08db7b515d90.svg";
const imgVector = "/figma-assets/68054a53b0881a89e0f5a6888dea55fbdc0f344d.svg";
const imgVector1 = "/figma-assets/a591f6f649166f92e69162b79af96214bc903a27.svg";
const imgVector2 = "/figma-assets/f34e5fb518617c81d8c4196c936e8a7856f4fe47.svg";
const imgVector3 = "/figma-assets/1d8c5010de0b05f5be92e8d29ce2c54531f2cbe7.svg";
const imgVector4 = "/figma-assets/49710788c601a43a380044c00fdb0fb741bc4f28.svg";
const imgVector5 = "/figma-assets/6c8d1396bd21ab0c90f405ccd43fb2fda9a1a107.svg";
const imgVector6 = "/figma-assets/06759ffbe4a8de7f9c144ec24c3c60c9210d93eb.svg";
const imgIcon2 = "/figma-assets/93d06dddb6b7ce1c46d28acfb49678c29835355f.svg";
const imgCellularConnection = "/figma-assets/a4198387082605f2a8f9d8ad6d1d21e9ed03679f.svg";
const imgWifi = "/figma-assets/5f2f33dd898f106cc9bf144bc1aa9d551e751172.svg";
const imgFrame = "/figma-assets/61b774f95a59e641835654a61344b08c890ba989.svg";

const CHAT_SCREEN_COMPONENTS = {
  radar: RadarBriefScreen,
  "q-liuyi-member-benefits": QLiuyiMemberBenefitsScreen,
  "q-liuyi-privacy-guide": QLiuyiPrivacyGuideScreen,
  "q-liuyi-settings": QLiuyiSettingsScreen,
  "qzone-dynamics": QzoneDynamicsScreen,
  agent: AgentChatScreen,
  "group-agent": AgentChatScreen,
  "group-special-attention": AgentChatScreen,
  "private-agent": AgentChatScreen,
  "private-special-attention": AgentChatScreen,
  "private-special-attention-records": AgentChatScreen,
  "group-intern-timeline": GroupSummaryTimeline,
  "group-summary-timeline": GroupSummaryTimeline,
  "private-pinned": FigmaPrivatePinned,
  "private-friend": FigmaPrivateFriend,
  "group-contest": FigmaGroupContest,
  "group-intern": FigmaGroupIntern,
  "group-close": FigmaGroupClose,
  "group-hobby": FigmaGroupHobby,
  "group-game": FigmaGroupGame,
};

const HOME_CHAT_HOTSPOTS = [
  { id: "private-pinned", label: "打开 Snapper 聊天", top: 156 },
  { id: "group-contest", label: "打开 2026PCG AI产品大赛群聊", top: 302 },
  { id: "group-intern", label: "打开 FDU游戏实习/交流群", top: 375 },
  { id: "group-close", label: "打开 602仙女聚集地 群聊", top: 448 },
  { id: "private-friend", label: "打开 Bread Cat 聊天", top: 521 },
  { id: "group-hobby", label: "打开 登山同好社 群聊", top: 594 },
  { id: "group-game", label: "打开 今晚开黑 群聊", top: 667 },
];

const HOME_CHAT_UNREADS = {
  "private-pinned": { count: 1, kind: "private", left: 52, top: 167 },
  "group-contest": { count: 287, kind: "group", left: 52, top: 310 },
  "group-intern": { count: 272, kind: "group", left: 52, top: 382 },
  "group-close": { count: 185, kind: "group", left: 51, top: 459 },
  "private-friend": { count: 1, kind: "private", left: 52, top: 532 },
  "group-hobby": { count: 201, kind: "group", left: 52, top: 605 },
  "group-game": { count: 475, kind: "group", left: 52, top: 678 },
};

const PRIVATE_SPECIAL_ATTENTION_MEMORIES = {
  "private-pinned": {
    sections: [
      {
        items: [
          "6月30日14点 线性代数考试",
          "7月2日18点 学术伦理考试",
        ],
        title: "期末考试安排",
      },
      {
        items: [
          "7月25日回老家吃喜酒",
          "8月3日-8月5日 实验室大组会",
        ],
        title: "出行安排",
      },
    ],
  },
};

const PRIVATE_THREAD_AVATARS = {
  "private-friend": "/figma-assets/67cc11c4cc26e66384acd1335de621af4d788cad.png",
  "private-pinned": "/figma-assets/27c89de13f337d66732b51203fb2143f97a18200.png",
};

function getPrivateSpecialAttentionRecords(threadId, threadTitle = "TA") {
  return {
    avatar: PRIVATE_THREAD_AVATARS[threadId],
    sections: PRIVATE_SPECIAL_ATTENTION_MEMORIES[threadId]?.sections ?? [],
    subjectName: threadTitle,
    title: `有关${threadTitle}的特别留意记忆：`,
  };
}
const HOME_GROUP_CHAT_IDS = new Set(Object.keys(GROUP_MESSAGES_BY_ID));
const HOME_CHAT_FINAL_TIMES = {
  "private-pinned": "21:43",
  "group-contest": "22:35",
  "group-intern": "21:05",
  "group-close": "22:00",
  "private-friend": "22:23",
  "group-hobby": "22:40",
  "group-game": "22:35",
};

function homeBriefingListTop(top) {
  return HOME_BRIEFING_ENTRY_OFFSET + top - HOME_CHAT_LIST_STAGE_TOP;
}

function homeListLocalLeft(left) {
  return left - HOME_PHONE_STAGE_LEFT;
}

function formatUnreadCount(count) {
  return count > 99 ? "99+" : String(count);
}

function HomeUnreadBadge({ count, kind, left, top }) {
  if (!count) {
    return null;
  }

  return (
    <span
      className={`qq-home-unread-badge qq-home-unread-badge-${kind}`}
      style={{ left, top }}
    >
      {formatUnreadCount(count)}
    </span>
  );
}

function HomeFeatureIntroSheet({ onComplete, onOpenSettings }) {
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [privacyGuideVisible, setPrivacyGuideVisible] = useState(false);
  const [showCelebration, setShowCelebration] = useState(() => !hasSeenHomeFeatureCelebration());

  useEffect(() => {
    if (!showCelebration) return undefined;

    storeHomeFeatureCelebrationSeen();
    const timer = window.setTimeout(() => setShowCelebration(false), 2100);
    return () => window.clearTimeout(timer);
  }, [showCelebration]);

  function completeWithExit() {
    if (!privacyAccepted || leaving) return;
    setLeaving(true);
    window.setTimeout(onComplete, 360);
  }

  function openSettingsWithExit() {
    if (leaving) return;
    setLeaving(true);
    window.setTimeout(onOpenSettings, 360);
  }

  if (privacyGuideVisible) {
    return (
      <div className="home-feature-intro-layer pointer-events-auto">
        <div className="home-feature-intro-backdrop" />
        <div className="home-feature-intro-clear" />
        <section
          aria-label="Q留意隐私保护指引"
          className="home-feature-intro-sheet home-feature-privacy-guide-sheet"
        >
          <QLiuyiPrivacyGuideContent
            compact
            onBack={() => setPrivacyGuideVisible(false)}
          />
        </section>
      </div>
    );
  }

  return (
    <div className={`home-feature-intro-layer pointer-events-auto ${leaving ? "is-leaving" : ""}`}>
      <div className="home-feature-intro-backdrop" />
      <div className="home-feature-intro-clear" />
      <section className="home-feature-intro-sheet" aria-label="Q留意新功能介绍">
        {showCelebration && (
          <div className="home-feature-celebration" aria-hidden="true">
            <span className="home-feature-celebration-emoji">🎉</span>
            {Array.from({ length: 22 }, (_, index) => (
              <i
                className={`home-feature-confetti home-feature-confetti-${index + 1}`}
                key={index}
              />
            ))}
          </div>
        )}
        <div className="home-feature-intro-handle" />
        <div className="home-feature-intro-hero">
          <div className="home-feature-intro-icon">
            <img alt="" src="/figma-assets/q-liuyi/spark.svg" />
          </div>
          <h2>Q留意 已上线</h2>
          <p>暂离期间，替你留意关心的ta与新鲜事</p>
        </div>
        <div className="home-feature-intro-points" aria-label="功能亮点">
          <div className="home-feature-intro-point">
            <span className="home-feature-intro-point-icon">
              <img alt="" src="/figma-assets/q-liuyi/feature-intro/highlight.svg" />
            </span>
            <span>
              <strong>帮你划重点，告别99+焦虑</strong>
              <em>专属开屏简报与未读整理，一键秒回社交现场</em>
            </span>
          </div>
          <div className="home-feature-intro-point">
            <span className="home-feature-intro-point-icon">
              <img alt="" src="/figma-assets/q-liuyi/feature-intro/preference.svg" />
            </span>
            <span>
              <strong>记住你的偏好，越用越默契</strong>
              <em>主动学习你的反馈与爱看，持续优化关注优先级</em>
            </span>
          </div>
          <div className="home-feature-intro-point">
            <span className="home-feature-intro-point-icon">
              <img alt="" src="/figma-assets/q-liuyi/feature-intro/qa.svg" />
            </span>
            <span>
              <strong>有问必答，轻松备忘</strong>
              <em>聊天话题随时提问，怕漏重点稍后提醒</em>
            </span>
          </div>
        </div>
        <button
          aria-pressed={privacyAccepted}
          className={`home-feature-privacy-row ${privacyAccepted ? "is-checked" : ""}`}
          onClick={() => setPrivacyAccepted((current) => !current)}
          type="button"
        >
          <span className="home-feature-privacy-check" />
          <span>
            开启即代表你同意
            <span
              className="home-feature-privacy-link"
              onClick={(event) => {
                event.stopPropagation();
                setPrivacyGuideVisible(true);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  event.stopPropagation();
                  setPrivacyGuideVisible(true);
                }
              }}
              role="link"
              tabIndex={0}
            >
              《Q留意隐私保护指引》
            </span>
            ，允许 Q留意在你授权的会话范围内读取聊天记录，用于生成简报、问答和提醒。你可随时在设置中关闭或调整范围。
          </span>
        </button>
        <button
          className={`home-feature-primary ${privacyAccepted ? "is-enabled" : ""}`}
          disabled={!privacyAccepted || leaving}
          onClick={completeWithExit}
          type="button"
        >
          立即体验
        </button>
        <div className="home-feature-secondary-row">
          <button
            className="home-feature-secondary"
            disabled={leaving}
            type="button"
          >
            暂不体验
          </button>
          <button
            className="home-feature-secondary"
            disabled={leaving}
            onClick={openSettingsWithExit}
            type="button"
          >
            查看设置
          </button>
        </div>
      </section>
    </div>
  );
}

const HOME_GROUP_MESSAGES = {
  "group-contest": contestMessages,
  "group-intern": gameInternMessages,
  "group-close": dormMessages,
  "group-hobby": hobbyMessages,
  "group-game": nightGameMessages,
};

function initialHomeUnreadCounts() {
  return Object.fromEntries(
    Object.entries(HOME_CHAT_UNREADS).map(([chatId, badge]) => [
      chatId,
      badge.count,
    ]),
  );
}

function clampNumber(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function messagesForHomePreview(chatId) {
  const recentThread = recentChatThreads.find((thread) => thread.id === chatId);
  const groupMessages = HOME_GROUP_MESSAGES[chatId];
  return groupMessages
    ? visibleGroupMessages(groupMessages)
    : recentThread?.messages ?? [];
}

function buildHomePreview(chatId, showNewFile = true, messageIndex = undefined) {
  const recentThread = recentChatThreads.find((thread) => thread.id === chatId);
  const messages = messagesForHomePreview(chatId);
  const rawIndex =
    typeof messageIndex === "number" ? Math.floor(messageIndex) : messages.length - 1;

  if (rawIndex < 0) return { hasNewFile: false, text: "" };

  const safeIndex = clampNumber(rawIndex, 0, messages.length - 1);
  const latest = messages[safeIndex];

  if (!latest) return { hasNewFile: false, text: "" };

  if (recentThread?.type === "private") {
    return { hasNewFile: false, text: latest.text };
  }

  const hasNewFile =
    showNewFile && messages.slice(0, safeIndex + 1).some(isGroupFileMessage);
  const imageText = latest.type === "image" ? "[图片]" : latest.text;

  return {
    hasNewFile,
    text: `${latest.sender}: ${imageText}`,
  };
}

function HomePreviewText({ preview }) {
  return (
    <span>
      {preview.hasNewFile && (
        <span className="qq-home-new-file-prefix">[新文件]</span>
      )}
      <span>{preview.text || " "}</span>
    </span>
  );
}

function HomeBriefingCopy({ highlight, text }) {
  const highlights = Array.isArray(highlight) ? highlight : highlight ? [highlight] : [];
  if (highlights.length === 0) {
    return <span className="qq-home-briefing-copy">{text}</span>;
  }

  const matches = highlights
    .map((item) => ({
      ...item,
      index: text.indexOf(item.text),
    }))
    .filter((item) => item.text && item.index >= 0)
    .sort((a, b) => a.index - b.index || b.text.length - a.text.length);

  if (matches.length === 0) {
    return <span className="qq-home-briefing-copy">{text}</span>;
  }

  const parts = [];
  let cursor = 0;

  matches.forEach((item, index) => {
    if (item.index < cursor) return;
    if (item.index > cursor) {
      parts.push(text.slice(cursor, item.index));
    }
    parts.push(
      <span className={`qq-home-briefing-copy-chip is-${item.kind}`} key={`${item.text}-${index}`}>
        {item.text}
      </span>,
    );
    cursor = item.index + item.text.length;
  });

  if (cursor < text.length) {
    parts.push(text.slice(cursor));
  }

  return (
    <span className="qq-home-briefing-copy">
      {parts}
    </span>
  );
}

const HOME_BRIEFING_TAG_CLASS = {
  activity: "activity",
  mention: "mention",
  special: "special",
  topic: "topic",
};

const HOME_BRIEFING_HIGHLIGHT_TERMS = [
  "产品策划",
  "大赛官助",
  "今天吃什么",
  "背包客老张",
  "上单别送",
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
];

function homeBriefingHighlightsForLine(line) {
  return HOME_BRIEFING_HIGHLIGHT_TERMS
    .filter((term) => line.summary.includes(term))
    .map((term) => ({
      kind: line.kind,
      text: term,
    }));
}

function compareHomeBriefingLines(a, b) {
  const priorityA = BRIEFING_TAG_PRIORITY.indexOf(a.tag);
  const priorityB = BRIEFING_TAG_PRIORITY.indexOf(b.tag);
  const safePriorityA = priorityA === -1 ? Number.MAX_SAFE_INTEGER : priorityA;
  const safePriorityB = priorityB === -1 ? Number.MAX_SAFE_INTEGER : priorityB;
  if (safePriorityA !== safePriorityB) return safePriorityA - safePriorityB;
  if ((b.score ?? 0) !== (a.score ?? 0)) return (b.score ?? 0) - (a.score ?? 0);
  return timelineValue(b.timeEnd) - timelineValue(a.timeEnd);
}

function buildHomeBriefingLines(snapshot = []) {
  return snapshot
    .map((block) => {
      const tag = getBlockBriefingTagId(block);
      if (!tag) return null;
      const avatar = getAvatarInfo(block.groupName, block.groupId);
      return {
        avatar,
        blockId: block.id,
        groupId: block.groupId,
        groupName: block.groupName,
        kind: HOME_BRIEFING_TAG_CLASS[tag] ?? "topic",
        score: block.score,
        summary: HOME_BRIEFING_SUMMARY_OVERRIDES[block.id] ?? sourceSummaryForBlock(block, tag),
        tag,
        timeEnd: block.timeEnd,
      };
    })
    .filter(Boolean)
    .sort(compareHomeBriefingLines);
}

function homeInitialBriefingLines(lines) {
  const lineById = new Map(lines.map((line) => [line.blockId, line]));
  return HOME_BRIEFING_INITIAL_LINE_IDS
    .map((blockId) => lineById.get(blockId))
    .filter(Boolean);
}

function HomeBriefingStats({ lines, unviewedLines }) {
  const totalCount = lines.length;
  const unviewedCount = unviewedLines.length;
  const allUnviewed = totalCount > 0 && unviewedCount === totalCount;
  const allViewed = totalCount > 0 && unviewedCount === 0;

  if (allViewed) {
    return (
      <span className="qq-home-briefing-stats">
        本次整理的{totalCount}张留意卡片已全部看完
      </span>
    );
  }

  if (!allUnviewed) {
    return (
      <span className="qq-home-briefing-stats">
        当前还剩
        <span className="qq-home-briefing-stats-number">{unviewedCount}</span>
        张留意卡片待查看
      </span>
    );
  }

  return (
    <span className="qq-home-briefing-stats">
      {HOME_BRIEFING_INITIAL_UNREAD_COUNT}条未读里，{HOME_BRIEFING_INITIAL_MENTION_COUNT}条
      <span className="qq-home-briefing-stat-chip is-mention">提到你</span>
      ，{HOME_BRIEFING_INITIAL_SPECIAL_COUNT}条
      <span className="qq-home-briefing-stat-chip is-special">特别留意</span>
    </span>
  );
}

function HomeBriefingCard({
  briefingLines = [],
  disabled = false,
  highlighted = false,
  onOpen,
  readBlockIds = new Set(),
}) {
  const unviewedLines = briefingLines.filter((line) => !readBlockIds.has(line.blockId));
  const allUnviewed = briefingLines.length > 0 && unviewedLines.length === briefingLines.length;
  const allViewed = briefingLines.length > 0 && unviewedLines.length === 0;
  const initialLines = homeInitialBriefingLines(briefingLines);
  const visibleLines =
    allUnviewed && initialLines.length === HOME_BRIEFING_INITIAL_LINE_IDS.length
      ? initialLines
      : unviewedLines.slice(0, 3);

  return (
    <div className={`qq-home-briefing-slot ${highlighted ? "is-home-tour-highlight" : ""}`}>
      <button
        aria-label="打开 Q留意简报"
        className={`qq-home-briefing-card ${highlighted ? "is-home-tour-highlight" : ""}`}
        disabled={disabled}
        onClick={onOpen}
        type="button"
      >
        <span className="qq-home-briefing-icon">
          <img alt="" src="/figma-assets/q-liuyi/spark.svg" />
        </span>
        <span className="qq-home-briefing-main">
          <span className="qq-home-briefing-head">
            <span className="qq-home-briefing-title">Q留意·简报</span>
            <span className="qq-home-briefing-time">
              更新于 {HOME_BRIEFING_UPDATED_AT}
            </span>
          </span>
          <HomeBriefingStats lines={briefingLines} unviewedLines={unviewedLines} />
          <span className="qq-home-briefing-highlights">
            {allViewed ? (
              <span className="qq-home-briefing-complete-note">
                可随时回看已阅读的卡片
              </span>
            ) : visibleLines.map((item) => (
              <span
                className={`qq-home-briefing-row qq-home-briefing-row-${item.kind}`}
                key={item.blockId}
                title={item.summary}
              >
                {item.avatar.image ? (
                  <img className="qq-home-briefing-avatar" alt="" src={item.avatar.image} />
                ) : (
                  <span
                    className="qq-home-briefing-avatar qq-home-briefing-avatar-fallback"
                    style={{ background: item.avatar.color }}
                  >
                    {item.avatar.char}
                  </span>
                )}
                <HomeBriefingCopy
                  highlight={homeBriefingHighlightsForLine(item)}
                  text={item.summary}
                />
              </span>
            ))}
          </span>
        </span>
        <span className="qq-home-briefing-chevron" aria-hidden="true">›</span>
      </button>
    </div>
  );
}

function formatHomeMessageTime(message, fallback = "") {
  const rawTime = String(message?.time ?? fallback ?? "").trim();
  const match = rawTime.match(/(\d{1,2}:\d{2})$/);
  return match?.[1] ?? rawTime;
}

function formatClockMinutes(totalMinutes) {
  const normalizedMinutes =
    ((Math.round(totalMinutes) % (24 * 60)) + 24 * 60) % (24 * 60);
  const hours = Math.floor(normalizedMinutes / 60);
  const minutes = normalizedMinutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function startupDemoSharedHomeTime(progress) {
  const minutes =
    STARTUP_DEMO_CLOCK_START_MINUTES +
    (STARTUP_DEMO_CLOCK_END_MINUTES - STARTUP_DEMO_CLOCK_START_MINUTES) * progress;
  return formatClockMinutes(minutes);
}

function initialHomeNewFileFlags() {
  return Object.fromEntries(
    Object.keys(HOME_CHAT_UNREADS).map((chatId) => [
      chatId,
      buildHomePreview(chatId).hasNewFile,
    ]),
  );
}

function finalHomePreviewMessageIndexes() {
  return Object.fromEntries(
    Object.keys(HOME_CHAT_UNREADS).map((chatId) => [
      chatId,
      messagesForHomePreview(chatId).length - 1,
    ]),
  );
}

function initialHomeTimes() {
  return Object.fromEntries(
    Object.keys(HOME_CHAT_UNREADS).map((chatId) => [
      chatId,
      HOME_CHAT_FINAL_TIMES[chatId] ??
        formatHomeMessageTime(messagesForHomePreview(chatId).at(-1)),
    ]),
  );
}

function buildStartupDemoHomeState(elapsedMs) {
  const activeMs = Math.max(0, elapsedMs - STARTUP_DEMO_HOLD_MS);
  const activeDuration = STARTUP_DEMO_DURATION_MS - STARTUP_DEMO_HOLD_MS;
  const progress = clampNumber(activeMs / activeDuration, 0, 1);
  const unreadCounts = initialHomeUnreadCounts();
  const previewMessageIndexes = finalHomePreviewMessageIndexes();
  const unreadNewFileFlags = initialHomeNewFileFlags();
  const times = initialHomeTimes();
  const sharedGroupTime = progress > 0 ? startupDemoSharedHomeTime(progress) : "";
  const chatIds = Object.keys(HOME_CHAT_UNREADS);

  for (const [index, chatId] of chatIds.entries()) {
    if (!HOME_GROUP_CHAT_IDS.has(chatId)) {
      continue;
    }

    const targetCount = HOME_CHAT_UNREADS[chatId].count;
    const messages = messagesForHomePreview(chatId);
    const chatProgress = clampNumber(progress * 1.04 - index * 0.006, 0, 1);

    unreadCounts[chatId] =
      targetCount <= 1
        ? chatProgress > 0.18
          ? targetCount
          : 0
        : Math.min(targetCount, Math.floor(targetCount * chatProgress));

    previewMessageIndexes[chatId] =
      messages.length > 0 && chatProgress > 0
        ? Math.floor((messages.length - 1) * chatProgress)
        : -1;

    unreadNewFileFlags[chatId] =
      previewMessageIndexes[chatId] >= 0 &&
      buildHomePreview(chatId, true, previewMessageIndexes[chatId]).hasNewFile;
    times[chatId] = previewMessageIndexes[chatId] >= 0 ? sharedGroupTime : "";
  }

  if (progress >= 1) {
    return {
      previewMessageIndexes: finalHomePreviewMessageIndexes(),
      times: initialHomeTimes(),
      unreadCounts: initialHomeUnreadCounts(),
      unreadNewFileFlags: initialHomeNewFileFlags(),
    };
  }

  return { previewMessageIndexes, times, unreadCounts, unreadNewFileFlags };
}

function FigmaQq({
  demoActive = false,
  demoModeEnabled = false,
  homeBriefingBlocks = [],
  homeBriefingReadBlockIds = new Set(),
  homeFeatureSheetVisible = false,
  onOpenChat,
  onOpenFeatureSettings = () => {},
  onCompleteFeatureIntro = () => {},
  previewMessageIndexes = {},
  showHomeBriefingTour = true,
  times = {},
  unreadNewFileFlags = {},
  unreadCounts = {},
}) {
  const [homeBriefingTourVisible, setHomeBriefingTourVisible] = useState(
    () => !demoModeEnabled && !hasTourBeenSeen(HOME_BRIEFING_TOUR_ID),
  );
  useEffect(() => {
    if (showHomeBriefingTour && homeBriefingTourVisible) {
      markTourSeen(HOME_BRIEFING_TOUR_ID);
    }
  }, [homeBriefingTourVisible, showHomeBriefingTour]);
  useEffect(() => {
    if ((demoActive || demoModeEnabled) && homeBriefingTourVisible) {
      setHomeBriefingTourVisible(false);
    }
  }, [demoActive, demoModeEnabled, homeBriefingTourVisible]);

  const previewFor = (chatId) => (
    <HomePreviewText
      preview={buildHomePreview(
        chatId,
        unreadNewFileFlags[chatId],
        previewMessageIndexes[chatId],
      )}
    />
  );
  const homeChatPreviews = {
    "private-pinned": previewFor("private-pinned"),
    "group-contest": previewFor("group-contest"),
    "group-intern": previewFor("group-intern"),
    "group-close": previewFor("group-close"),
    "private-friend": previewFor("private-friend"),
    "group-hobby": previewFor("group-hobby"),
    "group-game": previewFor("group-game"),
  };
  const homeBriefingHighlighted =
    !demoModeEnabled && showHomeBriefingTour && homeBriefingTourVisible;
  const homeBriefingLines = useMemo(
    () => buildHomeBriefingLines(homeBriefingBlocks),
    [homeBriefingBlocks],
  );
  const openHomeBriefing = () => {
    setHomeBriefingTourVisible(false);
    onOpenChat?.("radar");
  };

  return (
    <div className={`bg-black content-stretch flex flex-col items-start pt-[12px] px-[12px] relative rounded-[60px] shadow-[0px_25px_50px_0px_rgba(0,0,0,0.25)] size-full ${demoActive ? "qq-home-demo-active" : ""}`} data-node-id="9:658" data-name="主页">
      <div className="absolute bg-white h-[806px] left-[12px] overflow-clip rounded-[48px] top-[12px] w-[366px]" data-node-id="9:659" data-name="手机框">
        <div className="absolute bg-[#f5f5f5] content-stretch flex flex-col h-[820px] items-start left-0 top-0 w-[366px]" data-node-id="9:660" data-name="手机页面">
          <div className="bg-[#eff9ff] h-[144px] relative shrink-0 w-[366px]" data-node-id="9:661" data-name="顶部功能栏">
            <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex flex-col gap-[12px] items-start pt-[48px] px-[16px] relative size-full">
              <div className="content-stretch flex h-[42px] items-center justify-between relative shrink-0 w-full" data-node-id="9:662" data-name="Container">
                <div className="h-[42px] relative shrink-0 w-[82px]" data-node-id="9:663" data-name="Container">
                  <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex gap-[8px] items-center relative size-full">
                    <div className="flex-[1_0_0] h-[40px] min-w-px relative rounded-[16777200px]" data-node-id="9:664" data-name="Image (avatar)">
                      <img alt="" className="absolute bg-clip-padding border-0 border-[transparent] border-solid inset-0 max-w-none object-cover pointer-events-none rounded-[16777200px] size-full" src={imgImageAvatar} />
                      <div className="bg-clip-padding border-0 border-[transparent] border-solid overflow-clip relative rounded-[inherit] size-full">
                        <div className="absolute left-[-29px] size-[100px] top-[-29px]" data-node-id="9:665" />
                      </div>
                    </div>
                    <div className="h-[42px] relative shrink-0 w-[34px]" data-node-id="9:666" data-name="用户名">
                      <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex flex-col items-start relative size-full">
                        <div className="flex-[1_0_0] min-h-px relative w-[34px]" data-node-id="9:667" data-name="Text">
                          <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
                            <p className="absolute font-['Inter:Medium',sans-serif] font-medium leading-[25.5px] left-0 not-italic text-[#0a0a0a] text-[17px] top-[0.5px] tracking-[-0.4316px] whitespace-nowrap" data-node-id="9:668">
                              Cheese
                            </p>
                          </div>
                        </div>
                        <div className="h-[16.5px] relative shrink-0 w-[34px]" data-node-id="9:669" data-name="Text">
                          <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
                            <div className="absolute bg-[#ff6900] left-0 rounded-[16777200px] size-[8px] top-[4.25px]" data-node-id="9:670" data-name="Text" />
                            <p className="absolute font-['Inter:Regular','Noto_Sans_SC:Regular','Noto_Sans_JP:Regular',sans-serif] font-normal leading-[16.5px] left-[12px] not-italic text-[#ff6900] text-[11px] top-[0.5px] tracking-[0.0645px] whitespace-nowrap" data-node-id="9:671">
                              隐身
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="relative shrink-0 size-[34px]" data-node-id="9:672" data-name="加号">
                  <img alt="" className="absolute block inset-0 max-w-none size-full" src={img} />
                </div>
              </div>
              <div className="-translate-x-1/2 absolute bg-white content-stretch flex gap-[8px] h-[36px] items-center left-1/2 px-[12px] py-[8px] rounded-[10px] top-[102px] w-[334px]" data-node-id="9:675" data-name="搜索框">
                <div className="absolute h-[20px] left-[163px] top-[7px] w-[286px]" data-node-id="9:676" data-name="Text Input">
                  <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex items-center overflow-clip relative rounded-[inherit] size-full">
                    <div className="absolute content-stretch flex items-center justify-center left-0 top-[1.5px]" data-node-id="9:677">
                      <p className="font-['Inter:Regular','Noto_Sans_JP:Regular',sans-serif] font-normal leading-[normal] not-italic relative shrink-0 text-[#99a1af] text-[14px] tracking-[-0.1504px] whitespace-nowrap" data-node-id="9:678">
                        搜索
                      </p>
                    </div>
                  </div>
                </div>
                <div className="absolute left-[144px] size-[16px] top-[10px]" data-node-id="9:679" data-name="Icon">
                  <img alt="" className="absolute block inset-0 max-w-none size-full" src={imgIcon} />
                </div>
              </div>
            </div>
          </div>
          <div className="bg-white flex-[562.5_0_0] min-h-px relative w-[366px]" data-node-id="9:682" data-name="聊天列表">
            <div className="qq-home-chat-list-scroll bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex flex-col items-start relative rounded-[inherit] size-full">
              <HomeBriefingCard
                briefingLines={homeBriefingLines}
                disabled={demoActive || homeFeatureSheetVisible}
                highlighted={homeBriefingHighlighted}
                readBlockIds={homeBriefingReadBlockIds}
                onOpen={openHomeBriefing}
              />
              <div className="bg-[#eff9ff] border-[#f3f4f6] border-b border-solid content-stretch flex gap-[12px] h-[73px] items-center pb-[13px] pt-[12px] px-[16px] relative shrink-0 w-full" data-node-id="9:683" data-name="聊天窗口1">
                <div className="relative shrink-0 size-[46px]" data-node-id="9:684" data-name="头像1">
                  <img alt="" className="absolute block inset-0 max-w-none size-full" height="46" src={img1} width="46" />
                </div>
                <div className="flex-[274_0_0] h-[26.5px] min-w-px relative" data-node-id="9:685" data-name="Container">
                  <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
                    <div className="absolute content-stretch flex h-[22.5px] items-center justify-between left-0 right-[0.04px] top-0" data-node-id="9:686" data-name="Container">
                      <div className="h-[22px] relative shrink-0 w-[65px]" data-node-id="9:687" data-name="Heading 3">
                        <div className="qq-home-snapper-heading-frame bg-clip-padding border-0 border-[transparent] border-solid overflow-clip relative rounded-[inherit] size-full">
                          <p className="absolute font-['Inter:Medium',sans-serif] font-medium leading-[22.5px] left-0 not-italic text-[#0a0a0a] text-[15px] top-[-5.75px] tracking-[-0.2344px] w-[94px]" data-node-id="9:688">
                            Snapper
                          </p>
                        </div>
                      </div>
                      <div className="absolute h-[16px] left-[213px] top-[0.25px] w-[62.836px]" data-node-id="9:689" data-name="Text">
                        <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
                          <p className="absolute font-['Inter:Regular',sans-serif] font-normal leading-[16px] left-[31.84px] not-italic text-[#99a1af] text-[12px] top-0 whitespace-nowrap" data-node-id="9:690">
                            {times["private-pinned"] ?? HOME_CHAT_FINAL_TIMES["private-pinned"]}
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="absolute h-0 left-0 right-[0.04px] top-[26.5px]" data-node-id="9:691" data-name="Container" />
                  </div>
                </div>
                <div className="flex-[1_0_0] h-[20px] min-w-px" data-node-id="9:692" data-name="Container" />
                <div className="absolute h-[20px] left-[74px] top-[42px] w-[274px]" data-node-id="9:693" data-name="Paragraph">
                  <div className="bg-clip-padding border-0 border-[transparent] border-solid overflow-clip relative rounded-[inherit] size-full">
                    <p className="absolute font-['Inter:Regular','Noto_Sans_JP:Regular','Noto_Sans_SC:Regular',sans-serif] font-normal leading-[20px] left-0 not-italic text-[#6a7282] text-[14px] top-[0.5px] tracking-[-0.1504px] whitespace-nowrap" data-node-id="9:694">
                      {homeChatPreviews["private-pinned"]}
                    </p>
                  </div>
                </div>
              </div>
              <div className="border-[#f3f4f6] border-b border-solid h-[73px] relative shrink-0 w-full" data-node-id="9:695" data-name="聊天窗口2">
                <div className="absolute content-stretch flex flex-col gap-[4px] h-[46.5px] items-start left-[76px] top-[12.75px] w-[274px]" data-node-id="9:696" data-name="Container">
                  <div className="content-stretch flex h-[22.5px] items-center justify-between relative shrink-0 w-full" data-node-id="9:697" data-name="Container">
                    <div className="h-[22.5px] relative shrink-0 w-[45px]" data-node-id="9:698" data-name="Heading 3">
                      <div className="bg-clip-padding border-0 border-[transparent] border-solid overflow-clip relative rounded-[inherit] size-full">
                        <p className="absolute font-['Inter:Medium','Noto_Sans_JP:Medium',sans-serif] font-medium leading-[22.5px] left-0 not-italic text-[#0a0a0a] text-[15px] top-[-0.5px] tracking-[-0.2344px] whitespace-nowrap" data-node-id="9:699">
                          公众号
                        </p>
                      </div>
                    </div>
                    <div className="h-[16px] relative shrink-0 w-[30.789px]" data-node-id="9:700" data-name="Text">
                      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
                        <p className="absolute font-['Inter:Regular',sans-serif] font-normal leading-[16px] left-0 not-italic text-[#99a1af] text-[12px] top-px whitespace-nowrap" data-node-id="9:701">
                          22:36
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="content-stretch flex h-[20px] items-center justify-between relative shrink-0 w-full" data-node-id="9:702" data-name="Container">
                    <div className="h-[20px] relative shrink-0 w-[274px]" data-node-id="9:703" data-name="Paragraph">
                      <div className="bg-clip-padding border-0 border-[transparent] border-solid overflow-clip relative rounded-[inherit] size-full">
                        <p className="absolute font-['Inter:Regular','Noto_Sans_JP:Regular','Noto_Sans_SC:Regular',sans-serif] font-normal leading-[20px] left-0 not-italic text-[#6a7282] text-[14px] top-[0.5px] tracking-[-0.1504px] whitespace-nowrap" data-node-id="9:704">
                          生活精选: 好友看了吗，我来赚啦！
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="absolute left-[16px] size-[46px] top-[13px]" data-node-id="9:705" data-name="头像1">
                  <img alt="" className="absolute block inset-0 max-w-none size-full" height="46" src={img2} width="46" />
                </div>
              </div>
              <div className="border-[#f3f4f6] border-b border-solid h-[73px] relative shrink-0 w-full" data-node-id="9:706" data-name="聊天窗口3">
                <div className="absolute left-[16px] size-[48px] top-[12px]" data-node-id="9:707" data-name="Container" />
                <div className="absolute content-stretch flex flex-col gap-[4px] h-[46.5px] items-start left-[76px] top-[12.75px] w-[274px]" data-node-id="9:708" data-name="Container">
                  <div className="content-stretch flex h-[22.5px] items-center justify-between relative shrink-0 w-full" data-node-id="9:709" data-name="Container">
                    <div className="h-[22.5px] relative shrink-0 w-[227.445px]" data-node-id="9:710" data-name="Heading 3">
                      <div className="bg-clip-padding border-0 border-[transparent] border-solid overflow-clip relative rounded-[inherit] size-full">
                        <p className="absolute font-['Inter:Medium','Noto_Sans_JP:Medium','Noto_Sans_SC:Medium',sans-serif] font-medium leading-[22.5px] left-0 not-italic text-[#0a0a0a] text-[15px] top-[-0.5px] tracking-[-0.2344px] whitespace-nowrap" data-node-id="9:711">
                          2026PCG AI产品大赛
                        </p>
                      </div>
                    </div>
                    <div className="h-[16px] relative shrink-0 w-[29.727px]" data-node-id="9:712" data-name="Text">
                      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
                        <p className="absolute font-['Inter:Regular',sans-serif] font-normal leading-[16px] left-[-0.27px] not-italic text-[#99a1af] text-[12px] top-0 whitespace-nowrap" data-node-id="9:713">
                          {times["group-contest"] ?? HOME_CHAT_FINAL_TIMES["group-contest"]}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="content-stretch flex h-[20px] items-center justify-between relative shrink-0 w-full" data-node-id="9:714" data-name="Container">
                    <div className="h-[20px] relative shrink-0 w-[250px]" data-node-id="9:715" data-name="Paragraph">
                      <div className="bg-clip-padding border-0 border-[transparent] border-solid overflow-clip relative rounded-[inherit] size-full">
                        <p className="absolute font-['Inter:Regular','Noto_Sans_JP:Regular','Noto_Sans_SC:Regular',sans-serif] font-normal leading-[20px] left-0 not-italic text-[#6a7282] text-[14px] top-[0.5px] tracking-[-0.1504px] whitespace-nowrap" data-node-id="9:716">
                          {homeChatPreviews["group-contest"]}
                        </p>
                      </div>
                    </div>
                    <div className="relative shrink-0 size-[16px]" data-node-id="9:717" data-name="Icon">
                      <img alt="" className="absolute block inset-0 max-w-none size-full" src={imgIcon1} />
                    </div>
                  </div>
                </div>
                <div className="absolute left-[16px] size-[46px] top-[13px]" data-node-id="9:722" data-name="头像1">
                  <img alt="" className="absolute block inset-0 max-w-none size-full" height="46" src={img3} width="46" />
                </div>
                <div className="absolute bg-[#bbbdc0] h-[20.5px] left-[40px] rounded-[16777200px] top-[8px] w-[25.258px]" data-node-id="9:723" data-name="Container">
                  <p className="-translate-x-1/2 absolute font-['Inter:Regular',sans-serif] font-normal leading-[16.5px] left-[13px] not-italic text-[11px] text-center text-white top-[2.5px] tracking-[0.0645px] whitespace-nowrap" data-node-id="9:724">
                    99+
                  </p>
                </div>
              </div>
              <div className="border-[#f3f4f6] border-b border-solid h-[73px] relative shrink-0 w-full" data-node-id="9:725" data-name="聊天窗口4">
                <div className="absolute left-[16px] size-[48px] top-[12px]" data-node-id="9:726" data-name="Container">
                  <div className="absolute left-0 size-[46px] top-px" data-node-id="9:727" data-name="头像1">
                    <img alt="" className="absolute block inset-0 max-w-none size-full" height="46" src={img4} width="46" />
                  </div>
                  <div className="absolute bg-[#bbbdc0] h-[20.5px] left-[24px] rounded-[16777200px] top-[-5px] w-[25.734px]" data-node-id="9:728" data-name="Container">
                    <p className="-translate-x-1/2 absolute font-['Inter:Regular',sans-serif] font-normal leading-[16.5px] left-[13px] not-italic text-[11px] text-center text-white top-[2.5px] tracking-[0.0645px] whitespace-nowrap" data-node-id="9:729">
                      99+
                    </p>
                  </div>
                </div>
                <div className="absolute content-stretch flex flex-col gap-[4px] h-[46.5px] items-start left-[76px] top-[12.75px] w-[274px]" data-node-id="9:730" data-name="Container">
                  <div className="content-stretch flex h-[22.5px] items-center justify-between relative shrink-0 w-full" data-node-id="9:731" data-name="Container">
                    <div className="h-[22.5px] relative shrink-0 w-[181.273px]" data-node-id="9:732" data-name="Heading 3">
                      <div className="bg-clip-padding border-0 border-[transparent] border-solid overflow-clip relative rounded-[inherit] size-full">
                        <p className="absolute font-['Inter:Medium','Noto_Sans_JP:Medium','Noto_Sans_SC:Medium',sans-serif] font-medium leading-[22.5px] left-0 not-italic text-[#0a0a0a] text-[15px] top-[-0.5px] tracking-[-0.2344px] whitespace-nowrap" data-node-id="9:733">
                          FDU游戏实习/交流群
                        </p>
                      </div>
                    </div>
                    <div className="h-[16px] relative shrink-0 w-[59.43px]" data-node-id="9:734" data-name="Text">
                      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
                        <p className="absolute font-['Inter:Regular',sans-serif] font-normal leading-[16px] left-[29.43px] not-italic text-[#99a1af] text-[12px] top-0 whitespace-nowrap" data-node-id="9:735">
                          {times["group-intern"] ?? HOME_CHAT_FINAL_TIMES["group-intern"]}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="content-stretch flex h-[20px] items-center justify-between relative shrink-0 w-full" data-node-id="9:736" data-name="Container">
                    <div className="h-[20px] relative shrink-0 w-[250px]" data-node-id="9:737" data-name="Paragraph">
                      <div className="bg-clip-padding border-0 border-[transparent] border-solid overflow-clip relative rounded-[inherit] size-full">
                        <p className="absolute font-['Inter:Regular','Noto_Sans_JP:Regular','Noto_Sans_SC:Regular',sans-serif] font-normal leading-[20px] left-0 not-italic text-[#6a7282] text-[14px] top-[0.5px] tracking-[-0.1504px] whitespace-nowrap" data-node-id="9:738">
                          {homeChatPreviews["group-intern"]}
                        </p>
                      </div>
                    </div>
                    <div className="relative shrink-0 size-[16px]" data-node-id="9:739" data-name="Icon">
                      <img alt="" className="absolute block inset-0 max-w-none size-full" src={imgIcon1} />
                    </div>
                  </div>
                </div>
              </div>
              <div className="border-[#f3f4f6] border-b border-solid content-stretch flex gap-[12px] h-[73px] items-center pb-[13px] pt-[12px] px-[16px] relative shrink-0 w-full" data-node-id="9:744" data-name="聊天窗口5">
                <div className="relative shrink-0 size-[46px]" data-node-id="9:745" data-name="头像1">
                  <img alt="" className="absolute block inset-0 max-w-none size-full" height="46" src={img5} width="46" />
                </div>
                <div className="flex-[274_0_0] h-[46.5px] min-w-px relative" data-node-id="9:746" data-name="Container">
                  <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex flex-col gap-[4px] items-start relative size-full">
                    <div className="content-stretch flex h-[22.5px] items-center justify-between relative shrink-0 w-full" data-node-id="9:747" data-name="Container">
                      <div className="h-[22.5px] relative shrink-0 w-[135px]" data-node-id="9:748" data-name="Heading 3">
                        <div className="bg-clip-padding border-0 border-[transparent] border-solid overflow-clip relative rounded-[inherit] size-full">
                          <p className="absolute font-['Inter:Medium','Noto_Sans_JP:Medium','Noto_Sans_SC:Medium',sans-serif] font-medium leading-[22.5px] left-0 not-italic text-[#0a0a0a] text-[15px] top-[-0.5px] tracking-[-0.2344px] whitespace-nowrap" data-node-id="9:749">
                            602仙女聚集地
                          </p>
                        </div>
                      </div>
                      <div className="h-[16px] relative shrink-0 w-[36px]" data-node-id="9:750" data-name="Text">
                        <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
                          <p className="absolute font-['Inter:Regular',sans-serif] font-normal leading-[16px] left-[6px] not-italic text-[#99a1af] text-[12px] top-0 whitespace-nowrap" data-node-id="9:751">
                            {times["group-close"] ?? HOME_CHAT_FINAL_TIMES["group-close"]}
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="content-stretch flex h-[20px] items-center justify-between relative shrink-0 w-full" data-node-id="9:752" data-name="Container">
                      <div className="h-[20px] relative shrink-0 w-[250px]" data-node-id="9:753" data-name="Paragraph">
                        <div className="bg-clip-padding border-0 border-[transparent] border-solid overflow-clip relative rounded-[inherit] size-full">
                          <p className="absolute font-['Inter:Regular','Noto_Sans_SC:Regular','Noto_Sans_JP:Regular',sans-serif] font-normal leading-[20px] left-0 not-italic text-[#6a7282] text-[14px] top-[0.5px] tracking-[-0.1504px] whitespace-nowrap" data-node-id="9:754">
                            {homeChatPreviews["group-close"]}
                          </p>
                        </div>
                      </div>
                      <div className="relative shrink-0 size-[16px]" data-node-id="9:755" data-name="Icon">
                        <img alt="" className="absolute block inset-0 max-w-none size-full" src={imgIcon1} />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="absolute bg-[#bbbdc0] h-[20.5px] left-[39px] rounded-[16777200px] top-[11px] w-[25.734px]" data-node-id="23:2264" data-name="Container">
                  <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
                    <p className="-translate-x-1/2 absolute font-['Inter:Regular',sans-serif] font-normal leading-[16.5px] left-[13px] not-italic text-[11px] text-center text-white top-[2.5px] tracking-[0.0645px] whitespace-nowrap" data-node-id="23:2265">
                      99+
                    </p>
                  </div>
                </div>
              </div>
              <div className="border-[#f3f4f6] border-b border-solid content-stretch flex gap-[12px] h-[73px] items-center pb-[13px] pt-[12px] px-[16px] relative shrink-0 w-full" data-node-id="9:760" data-name="聊天窗口6">
                <div className="relative shrink-0 size-[46px]" data-node-id="9:761" data-name="头像1">
                  <img alt="" className="absolute block inset-0 max-w-none size-full" height="46" src={img6} width="46" />
                </div>
                <div className="flex-[274_0_0] h-[46.5px] min-w-px relative" data-node-id="9:762" data-name="Container">
                  <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex flex-col gap-[4px] items-start relative size-full">
                    <div className="content-stretch flex h-[22.5px] items-center justify-between relative shrink-0 w-full" data-node-id="9:763" data-name="Container">
                      <div className="h-[22.5px] relative shrink-0 w-[154.977px]" data-node-id="9:764" data-name="Heading 3">
                        <div className="bg-clip-padding border-0 border-[transparent] border-solid overflow-clip relative rounded-[inherit] size-full">
                          <p className="absolute font-['Inter:Medium',sans-serif] font-medium leading-[22.5px] left-0 not-italic text-[#0a0a0a] text-[15px] top-[-0.5px] tracking-[-0.2344px] whitespace-nowrap" data-node-id="9:765">{`Bread Cat `}</p>
                        </div>
                      </div>
                      <div className="h-[16px] relative shrink-0 w-[62.672px]" data-node-id="9:766" data-name="Text">
                        <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
                          <p className="absolute font-['Inter:Regular',sans-serif] font-normal leading-[16px] left-[29.67px] not-italic text-[#99a1af] text-[12px] top-0 whitespace-nowrap" data-node-id="9:767">
                            {times["private-friend"] ?? HOME_CHAT_FINAL_TIMES["private-friend"]}
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="content-stretch flex h-[20px] items-center justify-between relative shrink-0 w-full" data-node-id="9:768" data-name="Container">
                      <div className="h-[20px] relative shrink-0 w-[274px]" data-node-id="9:769" data-name="Paragraph">
                        <div className="bg-clip-padding border-0 border-[transparent] border-solid overflow-clip relative rounded-[inherit] size-full">
                          <p className="absolute font-['Inter:Regular','Noto_Sans_SC:Regular','Noto_Sans_JP:Regular',sans-serif] font-normal leading-[20px] left-0 not-italic text-[#6a7282] text-[14px] top-[0.5px] tracking-[-0.1504px] whitespace-nowrap" data-node-id="9:770">
                            {homeChatPreviews["private-friend"]}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="border-[#f3f4f6] border-b border-solid content-stretch flex gap-[12px] h-[73px] items-center pb-[13px] pt-[12px] px-[16px] relative shrink-0 w-full" data-node-id="9:771" data-name="聊天窗口7">
                <div className="relative shrink-0 size-[46px]" data-node-id="9:772" data-name="头像1">
                  <img alt="" className="absolute block inset-0 max-w-none size-full" height="46" src={img7} width="46" />
                </div>
                <div className="flex-[274_0_0] h-[46.5px] min-w-px relative" data-node-id="9:773" data-name="Container">
                  <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex flex-col gap-[4px] items-start relative size-full">
                    <div className="content-stretch flex h-[22.5px] items-center justify-between relative shrink-0 w-full" data-node-id="9:774" data-name="Container">
                      <div className="h-[22.5px] relative shrink-0 w-[171.563px]" data-node-id="9:775" data-name="Heading 3">
                        <div className="bg-clip-padding border-0 border-[transparent] border-solid overflow-clip relative rounded-[inherit] size-full">
                          <p className="absolute font-['Inter:Medium','Noto_Sans_JP:Medium',sans-serif] font-medium leading-[22.5px] left-0 not-italic text-[#0a0a0a] text-[15px] top-[-0.5px] tracking-[-0.2344px] whitespace-nowrap" data-node-id="9:776">
                            登山同好社
                          </p>
                        </div>
                      </div>
                      <div className="h-[16px] relative shrink-0 w-[63.391px]" data-node-id="9:777" data-name="Text">
                        <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
                          <p className="absolute font-['Inter:Regular',sans-serif] font-normal leading-[16px] left-[34.39px] not-italic text-[#99a1af] text-[12px] top-0 whitespace-nowrap" data-node-id="9:778">
                            {times["group-hobby"] ?? HOME_CHAT_FINAL_TIMES["group-hobby"]}
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="content-stretch flex h-[20px] items-center justify-between relative shrink-0 w-full" data-node-id="9:779" data-name="Container">
                      <div className="h-[20px] relative shrink-0 w-[250px]" data-node-id="9:780" data-name="Paragraph">
                        <div className="bg-clip-padding border-0 border-[transparent] border-solid overflow-clip relative rounded-[inherit] size-full">
                          <p className="absolute font-['Inter:Regular','Noto_Sans_JP:Regular',sans-serif] font-normal leading-[20px] left-0 not-italic text-[#6a7282] text-[14px] top-[0.5px] tracking-[-0.1504px] whitespace-nowrap" data-node-id="9:781">
                            {homeChatPreviews["group-hobby"]}
                          </p>
                        </div>
                      </div>
                      <div className="relative shrink-0 size-[16px]" data-node-id="9:782" data-name="Icon">
                        <img alt="" className="absolute block inset-0 max-w-none size-full" src={imgIcon1} />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="border-[#f3f4f6] border-b border-solid content-stretch flex gap-[12px] h-[73px] items-center pb-[13px] pt-[12px] px-[16px] relative shrink-0 w-full" data-node-id="9:787" data-name="聊天窗口8">
                <div className="relative shrink-0 size-[46px]" data-node-id="9:788" data-name="头像1">
                  <img alt="" className="absolute block inset-0 max-w-none size-full" height="46" src={img8} width="46" />
                </div>
                <div className="flex-[274_0_0] h-[46.5px] min-w-px relative" data-node-id="9:789" data-name="Container">
                  <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex flex-col gap-[4px] items-start relative size-full">
                    <div className="content-stretch flex h-[22.5px] items-center justify-between relative shrink-0 w-full" data-node-id="9:790" data-name="Container">
                      <div className="h-[22.5px] relative shrink-0 w-[117.805px]" data-node-id="9:791" data-name="Heading 3">
                        <div className="bg-clip-padding border-0 border-[transparent] border-solid overflow-clip relative rounded-[inherit] size-full">
                          <div className="absolute font-['Inter:Medium','Noto_Sans_JP:Medium',sans-serif] font-medium leading-[0] left-0 not-italic text-[#0a0a0a] text-[15px] top-[-0.5px] tracking-[-0.2344px] whitespace-nowrap" data-node-id="9:792">
                            <p className="leading-[22.5px] mb-0 whitespace-pre">今晚开黑</p>
                            <p className="leading-[22.5px] whitespace-pre">​</p>
                          </div>
                        </div>
                      </div>
                      <div className="h-[16px] relative shrink-0 w-[66.984px]" data-node-id="9:793" data-name="Text">
                        <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
                          <p className="absolute font-['Inter:Regular',sans-serif] font-normal leading-[16px] left-[37.98px] not-italic text-[#99a1af] text-[12px] top-0 whitespace-nowrap" data-node-id="9:794">
                            {times["group-game"] ?? HOME_CHAT_FINAL_TIMES["group-game"]}
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="content-stretch flex h-[20px] items-center justify-between relative shrink-0 w-full" data-node-id="9:795" data-name="Container">
                      <div className="h-[20px] relative shrink-0 w-[250px]" data-node-id="9:796" data-name="Paragraph">
                        <div className="bg-clip-padding border-0 border-[transparent] border-solid overflow-clip relative rounded-[inherit] size-full">
                          <p className="absolute font-['Inter:Regular','Noto_Sans_JP:Regular','Noto_Sans_SC:Regular',sans-serif] font-normal leading-[20px] left-0 not-italic text-[#6a7282] text-[14px] top-[0.5px] tracking-[-0.1504px] whitespace-nowrap" data-node-id="9:797">
                            {homeChatPreviews["group-game"]}
                          </p>
                        </div>
                      </div>
                      <div className="relative shrink-0 size-[16px]" data-node-id="9:798" data-name="Icon">
                        <img alt="" className="absolute block inset-0 max-w-none size-full" src={imgIcon1} />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              {Object.entries(HOME_CHAT_UNREADS).map(([chatId, badge]) => (
                <HomeUnreadBadge
                  count={unreadCounts[chatId] ?? 0}
                  key={chatId}
                  kind={badge.kind}
                  left={homeListLocalLeft(badge.left)}
                  top={homeBriefingListTop(badge.top)}
                />
              ))}
              {onOpenChat && HOME_CHAT_HOTSPOTS.map((hotspot) => (
                <button
                  aria-label={hotspot.label}
                  className="qq-home-hotspot"
                  disabled={demoActive}
                  key={hotspot.id}
                  onClick={() => onOpenChat(hotspot.id)}
                  style={{ left: 0, top: homeBriefingListTop(hotspot.top), width: 366, height: 73 }}
                  type="button"
                />
              ))}
            </div>
          </div>
          <div className="bg-white border-[#e5e7eb] border-solid border-t h-[92px] relative shrink-0 w-[366px]" data-node-id="9:803" data-name="底部功能栏+白边">
            <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex flex-col items-start pt-[9px] px-[16px] relative size-full">
              <div className="absolute content-stretch flex gap-[60px] items-center left-[8px] px-[28px] top-[9px] w-[334px]" data-node-id="9:804" data-name="底部功能栏">
                <div className="content-stretch flex flex-col gap-[4px] h-[44px] items-center relative shrink-0 w-[24px]" data-node-id="9:805" data-name="消息">
                  <div className="flex-[1_0_0] min-h-px relative w-[24px]" data-node-id="9:806" data-name="Icon">
                    <div className="bg-clip-padding border-0 border-[transparent] border-solid overflow-clip relative rounded-[inherit] size-full">
                      <div className="absolute inset-[12.47%_12.47%_8.33%_8.33%]" data-node-id="9:807" data-name="Vector">
                        <div className="absolute inset-[-5.26%]">
                          <img alt="" className="block max-w-none size-full" src={imgVector} />
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="h-[16px] relative shrink-0 w-[24px]" data-node-id="9:808" data-name="Text">
                    <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
                      <p className="absolute font-['Inter:Regular','Noto_Sans_JP:Regular',sans-serif] font-normal leading-[16px] left-[2px] not-italic text-[#1890ff] text-[10px] top-0 whitespace-nowrap" data-node-id="9:809">
                        消息
                      </p>
                    </div>
                  </div>
                </div>
                <div className="content-stretch flex flex-col gap-[4px] h-[44px] items-center relative shrink-0 w-[24px]" data-node-id="9:810" data-name="频道">
                  <div className="flex-[1_0_0] min-h-px relative w-[24px]" data-node-id="9:811" data-name="Icon">
                    <div className="bg-clip-padding border-0 border-[transparent] border-solid overflow-clip relative rounded-[inherit] size-full">
                      <div className="absolute inset-[37.5%_16.67%_62.5%_16.67%]" data-node-id="9:812" data-name="Vector">
                        <div className="absolute inset-[-1px_-6.25%]">
                          <img alt="" className="block max-w-none size-full" src={imgVector1} />
                        </div>
                      </div>
                      <div className="absolute inset-[62.5%_16.67%_37.5%_16.67%]" data-node-id="9:813" data-name="Vector">
                        <div className="absolute inset-[-1px_-6.25%]">
                          <img alt="" className="block max-w-none size-full" src={imgVector1} />
                        </div>
                      </div>
                      <div className="absolute inset-[12.5%_58.33%_12.5%_33.33%]" data-node-id="9:814" data-name="Vector">
                        <div className="absolute inset-[-5.56%_-50%]">
                          <img alt="" className="block max-w-none size-full" src={imgVector2} />
                        </div>
                      </div>
                      <div className="absolute inset-[12.5%_33.33%_12.5%_58.33%]" data-node-id="9:815" data-name="Vector">
                        <div className="absolute inset-[-5.56%_-50%]">
                          <img alt="" className="block max-w-none size-full" src={imgVector2} />
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="h-[16px] relative shrink-0 w-[24px]" data-node-id="9:816" data-name="Text">
                    <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
                      <p className="absolute font-['Inter:Regular','Noto_Sans_SC:Regular','Noto_Sans_JP:Regular',sans-serif] font-normal leading-[16px] left-[2px] not-italic text-[#4a5565] text-[10px] top-0 whitespace-nowrap" data-node-id="9:817">
                        频道
                      </p>
                    </div>
                  </div>
                </div>
                <div className="content-stretch flex flex-col gap-[4px] h-[44px] items-center relative shrink-0 w-[36px]" data-node-id="9:818" data-name="联系人">
                  <div className="flex-[1_0_0] min-h-px relative w-[24px]" data-node-id="9:819" data-name="Icon">
                    <div className="bg-clip-padding border-0 border-[transparent] border-solid overflow-clip relative rounded-[inherit] size-full">
                      <div className="absolute inset-[62.5%_33.33%_12.5%_8.33%]" data-node-id="9:820" data-name="Vector">
                        <div className="absolute inset-[-16.67%_-7.14%]">
                          <img alt="" className="block max-w-none size-full" src={imgVector3} />
                        </div>
                      </div>
                      <div className="absolute inset-[12.5%_45.83%_54.17%_20.83%]" data-node-id="9:821" data-name="Vector">
                        <div className="absolute inset-[-12.5%]">
                          <img alt="" className="block max-w-none size-full" src={imgVector4} />
                        </div>
                      </div>
                      <div className="absolute inset-[63.04%_8.33%_12.5%_79.17%]" data-node-id="9:822" data-name="Vector">
                        <div className="absolute inset-[-17.04%_-33.33%_-17.04%_-33.34%]">
                          <img alt="" className="block max-w-none size-full" src={imgVector5} />
                        </div>
                      </div>
                      <div className="absolute inset-[13.04%_20.8%_54.67%_66.67%]" data-node-id="9:823" data-name="Vector">
                        <div className="absolute inset-[-12.91%_-33.25%]">
                          <img alt="" className="block max-w-none size-full" src={imgVector6} />
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="h-[16px] relative shrink-0 w-[36px]" data-node-id="9:824" data-name="Text">
                    <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
                      <p className="absolute font-['Inter:Regular','Noto_Sans_SC:Regular','Noto_Sans_JP:Regular',sans-serif] font-normal leading-[16px] left-[3px] not-italic text-[#4a5565] text-[10px] top-0 whitespace-nowrap" data-node-id="9:825">
                        联系人
                      </p>
                    </div>
                  </div>
                </div>
                <div className="h-[44px] relative shrink-0 w-[24px]" data-node-id="9:826" data-name="动态">
                  <div className="absolute left-0 size-[24px] top-0" data-node-id="9:827" data-name="Container">
                    <div className="absolute left-0 size-[24px] top-0" data-node-id="9:828" data-name="Icon">
                      <img alt="" className="absolute block inset-0 max-w-none size-full" src={imgIcon2} />
                    </div>
                    <div className="absolute bg-[#fb2c36] left-[20px] rounded-[16777200px] size-[8px] top-[-4px]" data-node-id="9:830" data-name="Container" />
                  </div>
                  <div className="absolute h-[16px] left-0 top-[28px] w-[24px]" data-node-id="9:831" data-name="Text">
                    <p className="absolute font-['Inter:Regular','Noto_Sans_SC:Regular',sans-serif] font-normal leading-[16px] left-[2px] not-italic text-[#4a5565] text-[10px] top-0 whitespace-nowrap" data-node-id="9:832">
                      动态
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="absolute content-stretch flex flex-col h-[37px] items-start left-[113px] top-0 w-[143px]" data-node-id="9:833" data-name="刘海">
          <div className="bg-black h-[30px] rounded-bl-[20px] rounded-br-[20px] shrink-0 w-full" data-node-id="9:834" data-name="Container" />
        </div>
        <div className="absolute content-stretch flex gap-[154px] h-[49px] items-center justify-center left-[-27px] pb-[19px] pl-[45px] pr-[30px] pt-[24px] top-[-6px] w-[402px]" data-node-id="9:835" data-name="Status bar - iPhone">
          <div className="content-stretch flex flex-[1_0_0] h-[22px] items-center justify-center min-w-px pt-[1.5px] relative" data-node-id="9:836" data-name="Time">
            <p className="font-['SF_Pro:Semibold',sans-serif] font-[590] leading-[22px] relative shrink-0 text-[17px] text-black text-center whitespace-nowrap" data-node-id="9:837" style={{ fontVariationSettings: "'wdth' 100" }}>
              22:41
            </p>
          </div>
          <div className="content-stretch flex flex-[1_0_0] gap-[7px] h-[22px] items-center justify-center min-w-px pr-px pt-px relative" data-node-id="9:838" data-name="Levels">
            <div className="h-[12.226px] relative shrink-0 w-[19.2px]" data-node-id="9:839" data-name="Cellular Connection">
              <img alt="" className="absolute block inset-0 max-w-none size-full" src={imgCellularConnection} />
            </div>
            <div className="h-[12.328px] relative shrink-0 w-[17.142px]" data-node-id="9:840" data-name="Wifi">
              <img alt="" className="absolute block inset-0 max-w-none size-full" src={imgWifi} />
            </div>
            <div className="h-[13px] relative shrink-0 w-[27.328px]" data-node-id="9:841" data-name="Frame">
              <img alt="" className="absolute block inset-0 max-w-none size-full" src={imgFrame} />
            </div>
          </div>
        </div>
      </div>
      <div
        aria-hidden={!onOpenChat}
        className={`absolute inset-0 pointer-events-none ${
          homeFeatureSheetVisible ? "z-[70]" : "z-20"
        }`}
      >
        <button
          aria-label="打开 QQ动态"
          className="qq-home-dynamics-hotspot pointer-events-auto"
          disabled={demoActive}
          onClick={() => onOpenChat?.("qzone-dynamics")}
          type="button"
        />
        {!demoModeEnabled && showHomeBriefingTour && homeBriefingTourVisible && (
          <>
            <button
              aria-label="关闭开屏简报引导"
              className="qq-home-briefing-tour-catcher pointer-events-auto"
              onClick={() => setHomeBriefingTourVisible(false)}
              type="button"
            />
            <button
              aria-label="打开 Q留意简报"
              className="qq-home-briefing-tour-cutout pointer-events-auto"
              onClick={openHomeBriefing}
              type="button"
            />
            <div className="qq-home-briefing-tour-bubble">
              {HOME_BRIEFING_TOUR_TEXT}
            </div>
          </>
        )}
        {homeFeatureSheetVisible && (
          <HomeFeatureIntroSheet
            onComplete={onCompleteFeatureIntro}
            onOpenSettings={onOpenFeatureSettings}
          />
        )}
      </div>
    </div>
  );
}

export default function ExportedQQFrame({
  agentDraft = "",
  agentLoading = false,
  agentMessages = [],
  groupAgentSessions = {},
  groupSpecialAttentionSessions = {},
  homeFeatureIntroReady = true,
  specialAttentionRules = [],
  privateAgentSessions = {},
  privateSpecialAttentionSessions = {},
  onAgentDraftChange = () => {},
  onAgentSend = () => {},
  onClearSpecialAttentionRules = () => {},
  onGroupAgentDraftChange = () => {},
  onGroupSpecialAttentionDraftChange = () => {},
  onGroupAgentAskGuide = () => {},
  onGroupSpecialAttentionGuide = () => {},
  onGroupAgentSend = () => {},
  onPrivateAgentDraftChange = () => {},
  onPrivateSpecialAttentionDraftChange = () => {},
  onPrivateAgentGuide = () => {},
  onPrivateSpecialAttentionGuide = () => {},
  onPrivateAgentSend = () => {},
}) {
  const initialScreen = initialScreenFromHash();
  const [screenStack, setScreenStack] = useState(
    initialScreen ? [initialScreen] : []
  );
  const [chatTransition, setChatTransition] = useState(null);
  const [stagedChat, setStagedChat] = useState(initialScreen?.id ?? "private-pinned");
  const [homeUnreadCounts, setHomeUnreadCounts] = useState(initialHomeUnreadCounts);
  const [homeNewFileFlags, setHomeNewFileFlags] = useState(initialHomeNewFileFlags);
  const [startupDemoActive, setStartupDemoActive] = useState(false);
  const [homeFeatureIntroCompleted, setHomeFeatureIntroCompleted] = useState(
    hasCompletedHomeFeatureIntro,
  );
  const [startupDemoHomeState, setStartupDemoHomeState] = useState(() => ({
    previewMessageIndexes: finalHomePreviewMessageIndexes(),
    times: initialHomeTimes(),
    unreadCounts: initialHomeUnreadCounts(),
    unreadNewFileFlags: initialHomeNewFileFlags(),
  }));
  const [demoMode] = useState(isDemoModeEnabled);
  const activeScreen = screenStack[screenStack.length - 1] ?? null;
  const currentChat = activeScreen?.id ?? stagedChat;
  const homeFeatureIntroVisible =
    homeFeatureIntroReady &&
    !demoMode &&
    !startupDemoActive &&
    !homeFeatureIntroCompleted &&
    screenStack.length === 0;
  const initialQLiuyiSettingsRef = useRef(loadQLiuyiSettings());
  const initialSummaryFeedbackRef = useRef(loadStoredSummaryFeedback());

  const summaryFeedbackRef = useRef(initialSummaryFeedbackRef.current);
  const chatTransitionRef = useRef(null);
  const screenInstanceCounterRef = useRef(0);
  const summaryFeedbackToastTimerRef = useRef(null);
  const groupSheetAutoOpenedRef = useRef(new Set());
  const [qLiuyiSettings, setQLiuyiSettings] = useState(initialQLiuyiSettingsRef.current);
  const [summaryFeedback, setSummaryFeedback] = useState(initialSummaryFeedbackRef.current);
  const [summaryFeedbackToast, setSummaryFeedbackToast] = useState(null);
  const [remindersByBlockId, setRemindersByBlockId] = useState(loadStoredReminders);
  const [activeDueReminder, setActiveDueReminder] = useState(null);
  const [summaryBlocks, setSummaryBlocks] = useState(() =>
    applySummaryFeedback(
      prepareVisibleSummaryBlocks(demoSummaryBlocks),
      initialQLiuyiSettingsRef.current.personalizationEnabled
        ? initialSummaryFeedbackRef.current
        : {},
    ),
  );
  const displayedHomeUnreadCounts = startupDemoActive
    ? startupDemoHomeState.unreadCounts
    : homeUnreadCounts;
  const displayedHomeNewFileFlags = startupDemoActive
    ? startupDemoHomeState.unreadNewFileFlags
    : homeNewFileFlags;
  const displayedHomePreviewIndexes = startupDemoActive
    ? startupDemoHomeState.previewMessageIndexes
    : {};
  const displayedHomeTimes = startupDemoActive
    ? startupDemoHomeState.times
    : initialHomeTimes();
  const summaryBlocksWithSpecialAttention = useMemo(
    () =>
      applySpecialAttentionRules(
        summaryBlocks,
        qLiuyiSettings.personalizationEnabled ? specialAttentionRules : [],
      ),
    [qLiuyiSettings.personalizationEnabled, specialAttentionRules, summaryBlocks],
  );
  const effectiveSummaryBlocks = useMemo(
    () => filterSummaryBlocksBySettings(summaryBlocksWithSpecialAttention, qLiuyiSettings),
    [qLiuyiSettings, summaryBlocksWithSpecialAttention],
  );
  const recentSixHourSummaryBlocks = useMemo(
    () => getRecentSixHourUnreadBlocks(effectiveSummaryBlocks),
    [effectiveSummaryBlocks],
  );
  const [briefingSnapshot, setBriefingSnapshot] = useState(() => recentSixHourSummaryBlocks);
  const [readBlockIdsByGroup, setReadBlockIdsByGroup] = useState(() => ({}));
  const homeBriefingReadBlockIds = useMemo(() => {
    const merged = new Set();
    for (const readSet of Object.values(readBlockIdsByGroup)) {
      for (const blockId of readSet ?? []) {
        merged.add(blockId);
      }
    }
    return merged;
  }, [readBlockIdsByGroup]);

  const markBlockReadInGroup = useCallback((groupId, blockId) => {
    if (!groupId || !blockId) return;
    setReadBlockIdsByGroup((current) => {
      const existing = current[groupId];
      if (existing && existing.has(blockId)) return current;
      const nextSet = new Set(existing ?? []);
      nextSet.add(blockId);
      return { ...current, [groupId]: nextSet };
    });
  }, []);

  const completeHomeFeatureIntro = useCallback(() => {
    storeHomeFeatureIntroComplete();
    setHomeFeatureIntroCompleted(true);
  }, []);

  const openHomeFeatureSettings = useCallback(() => {
    openChat("q-liuyi-settings", { fromHomeFeatureIntro: true });
  }, []);

  const startStartupDemo = useCallback(() => {
    if (startupDemoActive) return;

    window.history.replaceState(null, "", window.location.pathname);
    setChatTransition(null);
    setScreenStack([]);
    setStagedChat("private-pinned");
    setActiveDueReminder(null);
    setSummaryFeedbackToast(null);
    setStartupDemoHomeState(buildStartupDemoHomeState(0));
    setBriefingSnapshot(recentSixHourSummaryBlocks);
    setReadBlockIdsByGroup({});
    setStartupDemoActive(true);
  }, [recentSixHourSummaryBlocks, startupDemoActive]);

  useEffect(() => {
    chatTransitionRef.current = chatTransition;
  }, [chatTransition]);

  useEffect(() => {
    return () => {
      if (summaryFeedbackToastTimerRef.current) {
        window.clearTimeout(summaryFeedbackToastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!startupDemoActive) return undefined;

    const startedAt = window.performance.now();
    const updateDemoState = () => {
      const elapsedMs = window.performance.now() - startedAt;
      setStartupDemoHomeState(buildStartupDemoHomeState(elapsedMs));

      if (elapsedMs >= STARTUP_DEMO_DURATION_MS) {
        setHomeUnreadCounts(initialHomeUnreadCounts());
        setHomeNewFileFlags(initialHomeNewFileFlags());
        setStartupDemoHomeState(buildStartupDemoHomeState(STARTUP_DEMO_DURATION_MS));
        setStartupDemoActive(false);
      }
    };

    updateDemoState();
    const timer = window.setInterval(updateDemoState, STARTUP_DEMO_TICK_MS);

    return () => window.clearInterval(timer);
  }, [startupDemoActive]);

  useEffect(() => {
    if (chatTransition?.phase !== "ready") return undefined;

    const frame = window.requestAnimationFrame(() => {
      setChatTransition((current) =>
        current?.key === chatTransition.key
          ? { ...current, phase: "enter" }
          : current,
      );
    });

    return () => window.cancelAnimationFrame(frame);
  }, [chatTransition?.key, chatTransition?.phase]);

  useEffect(() => {
    if (!chatTransition) return undefined;

    const transitionSettleMs = chatTransition.to?.fromRadarBrief
      ? RADAR_BRIEF_SUMMARY_SHEET_DELAY_MS + RADAR_BRIEF_SUMMARY_SHEET_DROP_MS + 40
      : CHAT_PANEL_TRANSITION_MS + 80;

    const timer = window.setTimeout(() => {
      if (chatTransitionRef.current?.key !== chatTransition.key) return;

      if (chatTransition.direction === "back") {
        setScreenStack((currentStack) => {
          const nextStack = currentStack.slice(0, -1);
          if (nextStack.length > 0 && chatTransition.to) {
            nextStack[nextStack.length - 1] = chatTransition.to;
          }
          return nextStack;
        });
      }
      setChatTransition((current) =>
        current?.key === chatTransition.key ? null : current,
      );
    }, transitionSettleMs);

    return () => window.clearTimeout(timer);
  }, [chatTransition?.key]);

  useEffect(() => {
    const viewport = document.querySelector(".qq-inner-viewport");
    if (!viewport) return undefined;

    const resetScrollLeft = () => {
      viewport.scrollLeft = 0;
    };

    resetScrollLeft();
    const frame = window.requestAnimationFrame(resetScrollLeft);
    const timer = window.setTimeout(resetScrollLeft, 480);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [activeScreen?.id, screenStack.length]);

  useEffect(() => {
    setSummaryBlocks((currentBlocks) =>
      applySummaryFeedback(
        prepareVisibleSummaryBlocks(currentBlocks),
        qLiuyiSettings.personalizationEnabled ? summaryFeedbackRef.current : {},
      ),
    );
  }, [qLiuyiSettings.personalizationEnabled]);

  const markSummaryBlockRead = useCallback((blockId) => {
    setSummaryBlocks((currentBlocks) =>
      currentBlocks.map((block) => {
        if (block.id !== blockId || block.read) {
          return block;
        }
        return { ...block, read: true };
      }),
    );
  }, []);

  const showSummaryFeedbackToast = useCallback((text, action) => {
    const payload =
      typeof text === "string" ? { message: text, action } : text;
    if (!payload?.message) return;
    setSummaryFeedbackToast(payload);
    if (summaryFeedbackToastTimerRef.current) {
      window.clearTimeout(summaryFeedbackToastTimerRef.current);
    }
    const durationMs = payload.action
      ? SUMMARY_FEEDBACK_TOAST_MS * 2.5
      : SUMMARY_FEEDBACK_TOAST_MS;
    summaryFeedbackToastTimerRef.current = window.setTimeout(() => {
      setSummaryFeedbackToast(null);
      summaryFeedbackToastTimerRef.current = null;
    }, durationMs);
  }, []);

  const dismissSummaryFeedbackToast = useCallback(() => {
    if (summaryFeedbackToastTimerRef.current) {
      window.clearTimeout(summaryFeedbackToastTimerRef.current);
      summaryFeedbackToastTimerRef.current = null;
    }
    setSummaryFeedbackToast(null);
  }, []);

  const updateQLiuyiSettings = useCallback((patch) => {
    setQLiuyiSettings((current) => {
      const next =
        typeof patch === "function"
          ? patch(current)
          : {
              ...current,
              ...patch,
            };
      storeQLiuyiSettings(next);
      return next;
    });
  }, []);

  const clearSummaryPreferences = useCallback(() => {
    summaryFeedbackRef.current = {};
    setSummaryFeedback({});
    storeSummaryFeedback({});
    onClearSpecialAttentionRules();
    setSummaryBlocks((currentBlocks) => applySummaryFeedback(currentBlocks, {}));
    showSummaryFeedbackToast("已清空 Q留意偏好记录");
  }, [onClearSpecialAttentionRules, showSummaryFeedbackToast]);

  const handleDisabledPersonalizationFeedback = useCallback(() => {
    showSummaryFeedbackToast("已关闭个性化偏好，开启后再调整排序");
  }, [showSummaryFeedbackToast]);

  const handleSummaryFeedback = useCallback((blockId, feedback) => {
    if (!qLiuyiSettings.personalizationEnabled) {
      handleDisabledPersonalizationFeedback();
      return;
    }

    setSummaryFeedback((currentFeedback) => {
      const nextRecord = normalizeFeedbackRecord(feedback);
      if (!nextRecord) return currentFeedback;

      const nextFeedback = { ...currentFeedback };
      const currentRecord = normalizeFeedbackRecord(currentFeedback[blockId]);
      const isCancelling = isSameFeedback(currentRecord, nextRecord);

      if (isCancelling) {
        delete nextFeedback[blockId];
      } else {
        nextFeedback[blockId] = nextRecord;
      }

      summaryFeedbackRef.current = nextFeedback;
      storeSummaryFeedback(nextFeedback);
      setSummaryBlocks((currentBlocks) => applySummaryFeedback(currentBlocks, nextFeedback));
      showSummaryFeedbackToast(
        isCancelling ? "已取消这条偏好" : `Q留意已按偏好调整：${feedbackToastText(nextRecord).replace(/^已记住：/, "")}`,
      );
      return nextFeedback;
    });
  }, [
    handleDisabledPersonalizationFeedback,
    qLiuyiSettings.personalizationEnabled,
    showSummaryFeedbackToast,
  ]);

  const handleScheduleReminder = useCallback((block, presetId = "10m") => {
    if (!block?.id) return;

    const reminder = buildReminderFromBlock(block, presetId);
    setRemindersByBlockId((current) => {
      const next = {
        ...current,
        [block.id]: reminder,
      };
      storeReminders(next);
      return next;
    });
    showSummaryFeedbackToast(`Q留意会在 ${formatReminderTime(reminder.remindAt)} 提醒你`);
  }, [showSummaryFeedbackToast]);

  const handleCancelReminder = useCallback((blockId) => {
    setRemindersByBlockId((current) => {
      if (!current[blockId]) return current;
      const next = { ...current };
      delete next[blockId];
      storeReminders(next);
      return next;
    });
    setActiveDueReminder((current) => (current?.blockId === blockId ? null : current));
  }, []);

  const handleCompleteReminder = useCallback((blockId) => {
    setRemindersByBlockId((current) => {
      const reminder = current[blockId];
      if (!reminder) return current;
      const next = {
        ...current,
        [blockId]: {
          ...reminder,
          completedAt: new Date().toISOString(),
          status: "done",
        },
      };
      storeReminders(next);
      return next;
    });
    setActiveDueReminder((current) => (current?.blockId === blockId ? null : current));
  }, []);

  const handleSnoozeReminder = useCallback((reminder, presetId = "10m") => {
    if (!reminder?.blockId) return;

    const remindAt = remindAtForPreset(presetId).toISOString();
    setRemindersByBlockId((current) => {
      const currentReminder = current[reminder.blockId] ?? reminder;
      const next = {
        ...current,
        [reminder.blockId]: {
          ...currentReminder,
          remindAt,
          status: "scheduled",
          snoozedAt: new Date().toISOString(),
        },
      };
      storeReminders(next);
      return next;
    });
    setActiveDueReminder(null);
    showSummaryFeedbackToast(`Q留意会在 ${formatReminderTime(remindAt)} 再提醒你`);
  }, [showSummaryFeedbackToast]);

  useEffect(() => {
    function checkDueReminders() {
      if (startupDemoActive) return;

      const dueReminder = Object.values(remindersByBlockId).find(isReminderDue);
      setActiveDueReminder((current) => {
        if (!dueReminder) return null;
        return current?.id === dueReminder.id ? current : dueReminder;
      });
    }

    checkDueReminders();
    const timer = window.setInterval(checkDueReminders, REMINDER_CHECK_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [remindersByBlockId, startupDemoActive]);

  function openChat(chatId, params = {}) {
    if (startupDemoActive) return;

    let effectiveParams = params;
    if (HOME_GROUP_CHAT_IDS.has(chatId)) {
      const alreadyAutoOpened = groupSheetAutoOpenedRef.current.has(chatId);
      if (params.fromRadarBrief) {
        groupSheetAutoOpenedRef.current.add(chatId);
      } else if (alreadyAutoOpened) {
        if (params.summarySheetInitialMode === undefined) {
          effectiveParams = { ...params, summarySheetInitialMode: "collapsed" };
        }
      } else {
        groupSheetAutoOpenedRef.current.add(chatId);
      }
    }

    const nextScreen = createChatScreen(chatId, effectiveParams);
    const shouldAnimateWithinChat = screenStack.length > 0;

    if (shouldAnimateWithinChat) {
      setChatTransition({
        direction: "forward",
        from: activeScreen ?? { id: currentChat },
        key: `${Date.now()}-${chatId}`,
        phase: "ready",
        to: nextScreen,
      });
    } else {
      setChatTransition(null);
    }

    if (Object.prototype.hasOwnProperty.call(HOME_CHAT_UNREADS, chatId)) {
      setHomeUnreadCounts((current) => ({ ...current, [chatId]: 0 }));
      setHomeNewFileFlags((current) => ({ ...current, [chatId]: false }));
    }
    setStagedChat(chatId);
    setScreenStack((prev) => [...prev, nextScreen]);
    window.history.replaceState(null, "", `#${chatId}`);
  }

  function replaceChat(chatId, params = {}) {
    if (startupDemoActive) return;

    let effectiveParams = params;
    if (HOME_GROUP_CHAT_IDS.has(chatId)) {
      const alreadyAutoOpened = groupSheetAutoOpenedRef.current.has(chatId);
      if (params.fromRadarBrief) {
        groupSheetAutoOpenedRef.current.add(chatId);
      } else if (alreadyAutoOpened) {
        if (params.summarySheetInitialMode === undefined) {
          effectiveParams = { ...params, summarySheetInitialMode: "collapsed" };
        }
      } else {
        groupSheetAutoOpenedRef.current.add(chatId);
      }
    }

    const nextScreen = createChatScreen(chatId, effectiveParams);

    setChatTransition(null);
    if (Object.prototype.hasOwnProperty.call(HOME_CHAT_UNREADS, chatId)) {
      setHomeUnreadCounts((current) => ({ ...current, [chatId]: 0 }));
      setHomeNewFileFlags((current) => ({ ...current, [chatId]: false }));
    }
    setStagedChat(chatId);
    setScreenStack([nextScreen]);
    window.history.replaceState(null, "", `#${chatId}`);
  }

  function returnToParentChat(chatId, params = {}) {
    if (screenStack.length > 1) {
      closeChat();
      return;
    }

    replaceChat(chatId, params);
  }

  function createChatScreen(chatId, params = {}) {
    screenInstanceCounterRef.current += 1;

    return {
      id: chatId,
      ...params,
      instanceKey:
        params.instanceKey ??
        `${chatId}-${Date.now()}-${screenInstanceCounterRef.current}`,
    };
  }

  function openReminderSource(reminder) {
    if (!reminder) return;
    handleCompleteReminder(reminder.blockId);
    openChat(reminder.groupId, {
      activeBlockId: reminder.blockId,
      scrollToMessageId: reminder.sourceMessageId,
    });
  }

  function handleRadarSettingsMenu(action) {
    if (action === "settings") {
      openChat("q-liuyi-settings");
      return;
    }

    if (action === "about") {
      openChat("q-liuyi-privacy-guide");
    }
  }

  function handlePrivateSpecialAttentionMenu(action, threadId) {
    if (action === "attention-records") {
      openChat("private-special-attention-records", { threadId });
      return;
    }

    handleRadarSettingsMenu(action);
  }

  function handlePrivateSpecialAttentionRecordsMenu(action) {
    if (action === "clear-attention-records") {
      return;
    }

    handleRadarSettingsMenu(action);
  }

  function closeChat() {
    if (startupDemoActive) return;

    if (screenStack.length <= 1) {
      setChatTransition(null);
      setScreenStack([]);
      window.history.replaceState(null, "", window.location.pathname);
      return;
    }

    const previousScreen = screenStack[screenStack.length - 2];
    const currentScreen = screenStack[screenStack.length - 1];
    const returnGroupAgentToCollapsedSummary =
      (currentScreen?.id === "group-agent" ||
        currentScreen?.id === "group-special-attention") &&
      HOME_GROUP_CHAT_IDS.has(previousScreen?.id);
    const targetScreen = returnGroupAgentToCollapsedSummary
      ? {
          ...previousScreen,
          fromRadarBrief: false,
          summarySheetInitialMode: "collapsed",
        }
      : previousScreen;

    setChatTransition({
      direction: "back",
      from: currentScreen,
      key: `${Date.now()}-back-${targetScreen.id}`,
      phase: "ready",
      to: targetScreen,
    });
    window.history.replaceState(null, "", `#${targetScreen.id}`);
  }

  function resetToHome() {
    setChatTransition(null);
    setScreenStack([]);
    setStagedChat("private-pinned");
    setActiveDueReminder(null);
    setSummaryFeedbackToast(null);
    setStartupDemoActive(false);
    setHomeFeatureIntroCompleted(false);
    groupSheetAutoOpenedRef.current = new Set();
    setStartupDemoHomeState({
      previewMessageIndexes: finalHomePreviewMessageIndexes(),
      times: initialHomeTimes(),
      unreadCounts: initialHomeUnreadCounts(),
      unreadNewFileFlags: initialHomeNewFileFlags(),
    });
    window.history.replaceState(null, "", window.location.pathname);
  }

  function openGroupAgent(groupId, options = {}) {
    const isSpecialAttentionAction = options.actionId === "special";
    openChat(isSpecialAttentionAction ? "group-special-attention" : "group-agent", {
      groupId,
      quickActionId: options.actionId,
    });
    if (options.actionId === "ask") {
      onGroupAgentAskGuide(groupId);
    }
    if (isSpecialAttentionAction) {
      onGroupSpecialAttentionGuide(groupId);
    }
    if (options.prompt) {
      void onGroupAgentSend(groupId, options.prompt, { quickActionId: options.actionId });
    }
  }

  function openPrivateAgent(threadId, options = {}) {
    const isSpecialAttentionAction = options.actionId === "special";
    openChat(isSpecialAttentionAction ? "private-special-attention" : "private-agent", {
      threadId,
      quickActionId: options.actionId,
    });
    if (options.actionId === "ask") {
      onPrivateAgentGuide(threadId);
    }
    if (isSpecialAttentionAction) {
      onPrivateSpecialAttentionGuide(threadId);
    }
    if (options.prompt) {
      void onPrivateAgentSend(threadId, options.prompt, {
        quickActionId: options.actionId,
      });
    }
  }

  function renderChatScreen(screen = activeScreen ?? { id: stagedChat }) {
    const screenId = screen?.id ?? stagedChat;
    const ActiveChat = CHAT_SCREEN_COMPONENTS[screenId] ?? FigmaPrivatePinned;
    const screenGroupAgentGroupId = screen?.groupId ?? "group-contest";
    const screenPrivateAgentThreadId = screen?.threadId ?? "private-pinned";
    const screenPrivateThread = recentChatThreads.find(
      (thread) => thread.id === screenPrivateAgentThreadId,
    );
    const isForwardTransitionTarget =
      chatTransition?.direction === "forward" && chatTransition.to === screen;
    const fromRadarBrief = Boolean(screen?.fromRadarBrief);
    const screenInstanceKey = screen?.instanceKey ?? screenId;
    const summarySheetAutoOpenReady = !isForwardTransitionTarget || fromRadarBrief;
    // Home-entry group sheets should not start their drawer animation while the chat panel is still sliding in.
    const shouldDelayHomeGroupSummarySheet =
      HOME_GROUP_CHAT_IDS.has(screenId) &&
      !fromRadarBrief &&
      screenStack.length === 1 &&
      !chatTransition &&
      screen?.summarySheetInitialMode === undefined;
    const summarySheetAutoOpenDelayMs =
      fromRadarBrief && isForwardTransitionTarget
        ? RADAR_BRIEF_SUMMARY_SHEET_DELAY_MS
        : shouldDelayHomeGroupSummarySheet
          ? HOME_GROUP_SUMMARY_SHEET_DELAY_MS
        : 0;
    const summarySheetInitiallyOpen = fromRadarBrief && !isForwardTransitionTarget;
    const summarySheetSkipOpenAnimation = summarySheetInitiallyOpen;
    const summarySheetInitialHeight =
      demoMode && fromRadarBrief ? DEMO_RADAR_SUMMARY_SHEET_HEIGHT : undefined;
    const screenGroupAgentSession = groupAgentSessions[screenGroupAgentGroupId] ?? {
      draft: "",
      loading: false,
      messages: [
        {
          id: `group-agent-welcome-${screenGroupAgentGroupId}`,
          role: "assistant",
          text: "大家聊过的都可以问我哦，不知道大家聊了什么也可以问我",
        },
      ],
      title: `小企鹅QQAgent · ${getGroupChatTitle(screenGroupAgentGroupId)}`,
    };
    const screenGroupSpecialAttentionSession =
      groupSpecialAttentionSessions[screenGroupAgentGroupId] ?? {
        draft: "",
        loading: false,
        messages: [
          {
            id: `group-special-attention-guide-${screenGroupAgentGroupId}`,
            role: "assistant",
            suggestions: [
              "帮我关注重要通知和截止时间",
              "以后有关我的名字和安排都特别留意",
              "帮我特别留意需要我回复的消息",
            ],
            text: "你可以告诉我感兴趣的话题，让我为你特别留意。\n\n试试这样说：",
          },
        ],
        title: "特别留意",
      };
    const screenPrivateAgentSession = privateAgentSessions[screenPrivateAgentThreadId] ?? {
      draft: "",
      loading: false,
      messages: [
        {
          id: `private-agent-welcome-${screenPrivateAgentThreadId}`,
          role: "assistant",
          text: "这段单聊都可以问我。我可以帮你总结话题、提炼待办提醒，也可以回答聊天里的具体问题。",
        },
      ],
      title: `Q留意 · ${screenPrivateThread?.title ?? "单聊"}`,
    };
    const screenPrivateSpecialAttentionSession =
      privateSpecialAttentionSessions[screenPrivateAgentThreadId] ?? {
        draft: "",
        loading: false,
        messages: [
          {
            id: `private-special-attention-guide-${screenPrivateAgentThreadId}`,
            role: "assistant",
            suggestions: [
              "Snapper提到想去吃的餐厅就帮我记下来",
              "帮我留意Snapper想去的毕业旅行目的地",
              "帮我留意Snapper的课程表变动情况",
            ],
            text: "告诉我你想留意关于TA的哪些事。以后聊天里再提到相关内容，我都会帮你记下来，也可以在简报中提醒你。\n试试这样说：",
          },
        ],
        title: "特别留意",
      };
    const screenPrivateSpecialAttentionRecords =
      getPrivateSpecialAttentionRecords(
        screenPrivateAgentThreadId,
        screenPrivateThread?.title ?? "TA",
      );

    if (screenId === "agent") {
      return (
        <AgentChatScreen
          draft={agentDraft}
          loading={agentLoading}
          messages={agentMessages}
          onDraftChange={onAgentDraftChange}
          onSend={onAgentSend}
        />
      );
    }

    if (screenId === "group-agent") {
      return (
        <AgentChatScreen
          assistantAvatar="🐧"
          draft={screenGroupAgentSession.draft}
          inputPlaceholder="问问这个群聊过什么..."
          linkedGroupTitle={getGroupChatTitle(screenGroupAgentGroupId)}
          loading={screenGroupAgentSession.loading}
          loadingText="Q留意正在读取上下文"
          messages={screenGroupAgentSession.messages}
          onClearPreferences={clearSummaryPreferences}
          onDraftChange={(nextDraft) =>
            onGroupAgentDraftChange(screenGroupAgentGroupId, nextDraft)
          }
          onOpenSettingsMenu={handleRadarSettingsMenu}
          onSend={(message) =>
            onGroupAgentSend(screenGroupAgentGroupId, message, {
              quickActionId: screen?.quickActionId,
            })
          }
          quickActionId={screen?.quickActionId}
          title={screenGroupAgentSession.title}
          variant="q-liuyi"
        />
      );
    }

    if (screenId === "group-special-attention") {
      return (
        <AgentChatScreen
          assistantAvatar="🐧"
          draft={screenGroupSpecialAttentionSession.draft}
          headerTitle={screenGroupSpecialAttentionSession.title}
          inputPlaceholder="告诉 Q留意你想特别留意什么..."
          linkedGroupTitle={getGroupChatTitle(screenGroupAgentGroupId)}
          loading={screenGroupSpecialAttentionSession.loading}
          loadingText="Q留意正在记住你的留意偏好"
          messages={screenGroupSpecialAttentionSession.messages}
          onClearPreferences={clearSummaryPreferences}
          onDraftChange={(nextDraft) =>
            onGroupSpecialAttentionDraftChange(screenGroupAgentGroupId, nextDraft)
          }
          onOpenSettingsMenu={handleRadarSettingsMenu}
          onSend={(message) =>
            onGroupAgentSend(screenGroupAgentGroupId, message, {
              quickActionId: "special",
            })
          }
          quickActionId="special"
          title={screenGroupSpecialAttentionSession.title}
          variant="q-liuyi"
        />
      );
    }

    if (screenId === "private-agent") {
      return (
        <AgentChatScreen
          assistantAvatar="🐧"
          draft={screenPrivateAgentSession.draft}
          inputPlaceholder="问问这段单聊..."
          linkedGroupTitle={screenPrivateThread?.title ?? "单聊"}
          loading={screenPrivateAgentSession.loading}
          loadingText="Q留意正在读取上下文"
          messages={screenPrivateAgentSession.messages}
          onClearPreferences={clearSummaryPreferences}
          onDraftChange={(nextDraft) =>
            onPrivateAgentDraftChange(screenPrivateAgentThreadId, nextDraft)
          }
          onOpenSettingsMenu={handleRadarSettingsMenu}
          onSend={(message) =>
            onPrivateAgentSend(screenPrivateAgentThreadId, message, {
              quickActionId: screen?.quickActionId,
            })
          }
          quickActionId={screen?.quickActionId}
          title={screenPrivateAgentSession.title}
          variant="q-liuyi"
        />
      );
    }

    if (screenId === "private-special-attention") {
      return (
        <AgentChatScreen
          assistantAvatar="🐧"
          draft={screenPrivateSpecialAttentionSession.draft}
          headerTitle={screenPrivateSpecialAttentionSession.title}
          inputPlaceholder="告诉 Q留意你想特别留意什么..."
          linkedGroupTitle={screenPrivateThread?.title ?? "单聊"}
          loading={screenPrivateSpecialAttentionSession.loading}
          loadingText="Q留意正在记住你的留意偏好"
          messages={screenPrivateSpecialAttentionSession.messages}
          onClearPreferences={clearSummaryPreferences}
          onDraftChange={(nextDraft) =>
            onPrivateSpecialAttentionDraftChange(screenPrivateAgentThreadId, nextDraft)
          }
          onOpenSettingsMenu={(action) =>
            handlePrivateSpecialAttentionMenu(action, screenPrivateAgentThreadId)
          }
          onSend={(message) =>
            onPrivateAgentSend(screenPrivateAgentThreadId, message, {
              quickActionId: "special",
            })
          }
          quickActionId="special"
          showAttentionRecordsMenuItem
          title={screenPrivateSpecialAttentionSession.title}
          variant="q-liuyi"
        />
      );
    }

    if (screenId === "private-special-attention-records") {
      return (
        <AgentChatScreen
          attentionRecords={screenPrivateSpecialAttentionRecords}
          assistantAvatar="🐧"
          draft=""
          headerTitle="留意记录"
          hideInput
          loading={false}
          menuItems={[{ action: "clear-attention-records", label: "清空记录" }]}
          onClearPreferences={clearSummaryPreferences}
          onOpenSettingsMenu={handlePrivateSpecialAttentionRecordsMenu}
          title="留意记录"
          variant="q-liuyi"
        />
      );
    }

    if (screenId === "radar") {
      return (
        <RadarBriefScreen
          demoMode={demoMode}
          readBlockIdsByGroup={readBlockIdsByGroup}
          summaryBlocks={briefingSnapshot}
          remindersByBlockId={remindersByBlockId}
          qLiuyiSettings={qLiuyiSettings}
          onCancelReminder={handleCancelReminder}
          onBack={closeChat}
          onClearPreferences={clearSummaryPreferences}
          onNavigate={openChat}
          onOpenSettingsMenu={handleRadarSettingsMenu}
          onScheduleReminder={handleScheduleReminder}
        />
      );
    }

    if (screenId === "q-liuyi-settings") {
      return (
        <QLiuyiSettingsScreen
          settings={qLiuyiSettings}
          onChangeSettings={updateQLiuyiSettings}
          onClearPreferences={clearSummaryPreferences}
          onNavigate={(nextScreenId, params) => {
            if (nextScreenId === "radar") {
              if (screen?.fromHomeFeatureIntro) {
                closeChat();
                return;
              }
              returnToParentChat("radar");
              return;
            }
            openChat(nextScreenId, params);
          }}
        />
      );
    }

    if (screenId === "q-liuyi-member-benefits") {
      return (
        <QLiuyiMemberBenefitsScreen
          onNavigate={(nextScreenId, params) => {
            if (nextScreenId === "q-liuyi-settings") {
              returnToParentChat("q-liuyi-settings");
              return;
            }
            openChat(nextScreenId, params);
          }}
        />
      );
    }

    if (screenId === "q-liuyi-privacy-guide") {
      return <QLiuyiPrivacyGuideScreen onBack={closeChat} />;
    }

    if (screenId === "qzone-dynamics") {
      return (
        <QzoneDynamicsScreen
          summaryBlocks={effectiveSummaryBlocks}
          onBack={closeChat}
          onNavigate={openChat}
        />
      );
    }

    if (screenId === "group-intern-timeline" || screenId === "group-summary-timeline") {
      const legacyGroupId = screen?.groupId ?? "group-intern";
      const legacyProps = {
        demoMode,
        activeBlockId: screen?.focusBlockId,
        remindersByBlockId,
        summaryBlocks: effectiveSummaryBlocks,
        summarySheetInitialMode: screen?.summarySheetInitialMode,
        summarySheetInitialHeight,
        unreadSummaryBlocks: recentSixHourSummaryBlocks,
        persistedReadBlockIds: readBlockIdsByGroup[legacyGroupId],
        onPersistBlockRead: (blockId) => markBlockReadInGroup(legacyGroupId, blockId),
        onCancelReminder: handleCancelReminder,
        onMarkRead: markSummaryBlockRead,
        onScheduleReminder: handleScheduleReminder,
        onShowToast: showSummaryFeedbackToast,
        onSummaryFeedback: handleSummaryFeedback,
        onOpenGroupAgent: openGroupAgent,
      };

      if (legacyGroupId === "group-contest") {
        return <FigmaGroupContest key="legacy-group-contest" {...legacyProps} />;
      }
      if (legacyGroupId === "group-close") {
        return <FigmaGroupClose key="legacy-group-close" {...legacyProps} />;
      }
      if (legacyGroupId === "group-hobby") {
        return <FigmaGroupHobby key="legacy-group-hobby" {...legacyProps} />;
      }
      if (legacyGroupId === "group-game") {
        return <FigmaGroupGame key="legacy-group-game" {...legacyProps} />;
      }
      return <FigmaGroupIntern key="legacy-group-intern" {...legacyProps} />;
    }

    if (screenId === "group-intern") {
      return (
        <FigmaGroupIntern
          key={`group-intern-${screenInstanceKey}`}
          demoMode={demoMode}
          deferTourUntilSummaryClose={screen?.fromRadarBrief}
          scrollToMessageId={screen?.scrollToMessageId}
          activeBlockId={screen?.activeBlockId}
          remindersByBlockId={remindersByBlockId}
          summaryBlocks={effectiveSummaryBlocks}
          summarySheetAutoOpenDelayMs={summarySheetAutoOpenDelayMs}
          summarySheetInitialMode={screen?.summarySheetInitialMode}
          summarySheetInitialHeight={summarySheetInitialHeight}
          summarySheetInitiallyOpen={summarySheetInitiallyOpen}
          summarySheetAutoOpenReady={summarySheetAutoOpenReady}
          summarySheetSkipOpenAnimation={summarySheetSkipOpenAnimation}
          unreadSummaryBlocks={recentSixHourSummaryBlocks}
          persistedReadBlockIds={readBlockIdsByGroup["group-intern"]}
          onPersistBlockRead={(blockId) => markBlockReadInGroup("group-intern", blockId)}
          onCancelReminder={handleCancelReminder}
          onMarkRead={markSummaryBlockRead}
          onScheduleReminder={handleScheduleReminder}
          onShowToast={showSummaryFeedbackToast}
          onSummaryFeedback={handleSummaryFeedback}
          onOpenGroupAgent={openGroupAgent}
        />
      );
    }

    if (screenId === "group-contest") {
      return (
        <FigmaGroupContest
          key={`group-contest-${screenInstanceKey}`}
          demoMode={demoMode}
          deferTourUntilSummaryClose={screen?.fromRadarBrief}
          scrollToMessageId={screen?.scrollToMessageId}
          activeBlockId={screen?.activeBlockId}
          remindersByBlockId={remindersByBlockId}
          summaryBlocks={effectiveSummaryBlocks}
          summarySheetAutoOpenDelayMs={summarySheetAutoOpenDelayMs}
          summarySheetInitialMode={screen?.summarySheetInitialMode}
          summarySheetInitialHeight={summarySheetInitialHeight}
          summarySheetInitiallyOpen={summarySheetInitiallyOpen}
          summarySheetAutoOpenReady={summarySheetAutoOpenReady}
          summarySheetSkipOpenAnimation={summarySheetSkipOpenAnimation}
          unreadSummaryBlocks={recentSixHourSummaryBlocks}
          persistedReadBlockIds={readBlockIdsByGroup["group-contest"]}
          onPersistBlockRead={(blockId) => markBlockReadInGroup("group-contest", blockId)}
          onCancelReminder={handleCancelReminder}
          onMarkRead={markSummaryBlockRead}
          onScheduleReminder={handleScheduleReminder}
          onShowToast={showSummaryFeedbackToast}
          onSummaryFeedback={handleSummaryFeedback}
          onOpenGroupAgent={openGroupAgent}
        />
      );
    }

    if (screenId === "group-close") {
      return (
        <FigmaGroupClose
          key={`group-close-${screenInstanceKey}`}
          demoMode={demoMode}
          deferTourUntilSummaryClose={screen?.fromRadarBrief}
          scrollToMessageId={screen?.scrollToMessageId}
          activeBlockId={screen?.activeBlockId}
          remindersByBlockId={remindersByBlockId}
          summaryBlocks={effectiveSummaryBlocks}
          summarySheetAutoOpenDelayMs={summarySheetAutoOpenDelayMs}
          summarySheetInitialMode={screen?.summarySheetInitialMode}
          summarySheetInitialHeight={summarySheetInitialHeight}
          summarySheetInitiallyOpen={summarySheetInitiallyOpen}
          summarySheetAutoOpenReady={summarySheetAutoOpenReady}
          summarySheetSkipOpenAnimation={summarySheetSkipOpenAnimation}
          unreadSummaryBlocks={recentSixHourSummaryBlocks}
          persistedReadBlockIds={readBlockIdsByGroup["group-close"]}
          onPersistBlockRead={(blockId) => markBlockReadInGroup("group-close", blockId)}
          onCancelReminder={handleCancelReminder}
          onMarkRead={markSummaryBlockRead}
          onScheduleReminder={handleScheduleReminder}
          onShowToast={showSummaryFeedbackToast}
          onSummaryFeedback={handleSummaryFeedback}
          onOpenGroupAgent={openGroupAgent}
        />
      );
    }

    if (screenId === "group-hobby") {
      return (
        <FigmaGroupHobby
          key={`group-hobby-${screenInstanceKey}`}
          demoMode={demoMode}
          deferTourUntilSummaryClose={screen?.fromRadarBrief}
          scrollToMessageId={screen?.scrollToMessageId}
          activeBlockId={screen?.activeBlockId}
          remindersByBlockId={remindersByBlockId}
          summaryBlocks={recentSixHourSummaryBlocks}
          summarySheetAutoOpenDelayMs={summarySheetAutoOpenDelayMs}
          summarySheetInitialMode={screen?.summarySheetInitialMode}
          summarySheetInitialHeight={summarySheetInitialHeight}
          summarySheetInitiallyOpen={summarySheetInitiallyOpen}
          summarySheetAutoOpenReady={summarySheetAutoOpenReady}
          summarySheetSkipOpenAnimation={summarySheetSkipOpenAnimation}
          unreadSummaryBlocks={recentSixHourSummaryBlocks}
          persistedReadBlockIds={readBlockIdsByGroup["group-hobby"]}
          onPersistBlockRead={(blockId) => markBlockReadInGroup("group-hobby", blockId)}
          onCancelReminder={handleCancelReminder}
          onMarkRead={markSummaryBlockRead}
          onScheduleReminder={handleScheduleReminder}
          onShowToast={showSummaryFeedbackToast}
          onSummaryFeedback={handleSummaryFeedback}
          onOpenGroupAgent={openGroupAgent}
        />
      );
    }

    if (screenId === "group-game") {
      return (
        <FigmaGroupGame
          key={`group-game-${screenInstanceKey}`}
          demoMode={demoMode}
          deferTourUntilSummaryClose={screen?.fromRadarBrief}
          scrollToMessageId={screen?.scrollToMessageId}
          activeBlockId={screen?.activeBlockId}
          remindersByBlockId={remindersByBlockId}
          summaryBlocks={effectiveSummaryBlocks}
          summarySheetAutoOpenDelayMs={summarySheetAutoOpenDelayMs}
          summarySheetInitialMode={screen?.summarySheetInitialMode}
          summarySheetInitialHeight={summarySheetInitialHeight}
          summarySheetInitiallyOpen={summarySheetInitiallyOpen}
          summarySheetAutoOpenReady={summarySheetAutoOpenReady}
          summarySheetSkipOpenAnimation={summarySheetSkipOpenAnimation}
          unreadSummaryBlocks={recentSixHourSummaryBlocks}
          persistedReadBlockIds={readBlockIdsByGroup["group-game"]}
          onPersistBlockRead={(blockId) => markBlockReadInGroup("group-game", blockId)}
          onCancelReminder={handleCancelReminder}
          onMarkRead={markSummaryBlockRead}
          onScheduleReminder={handleScheduleReminder}
          onShowToast={showSummaryFeedbackToast}
          onSummaryFeedback={handleSummaryFeedback}
          onOpenGroupAgent={openGroupAgent}
        />
      );
    }

    return <ActiveChat demoMode={demoMode} onOpenPrivateAgent={openPrivateAgent} />;
  }

  return (
    <main className="figma-exact-page">
      <div className="qq-demo-side-actions">
        <button
          className="qq-demo-reset-button"
          disabled={startupDemoActive}
          onClick={resetToHome}
          type="button"
        >
          重置
        </button>
        <button
          className="qq-demo-start-button"
          disabled={startupDemoActive}
          onClick={startStartupDemo}
          type="button"
        >
          {startupDemoActive ? "演示中" : "开局演示"}
        </button>
      </div>
      <div className="figma-exact-scale">
        <div className="qq-phone-stage h-[844px] w-[390px]">
          <div aria-hidden="true" className="qq-static-phone-shell" />
          <div className="qq-inner-viewport">
            <div className="qq-inner-track" data-active={activeScreen ? "chat" : "home"}>
              <div className="qq-inner-panel">
                <div className="qq-cropped-figma-screen">
                  <FigmaQq
                    demoActive={startupDemoActive}
                    demoModeEnabled={demoMode}
                    homeBriefingBlocks={briefingSnapshot}
                    homeBriefingReadBlockIds={homeBriefingReadBlockIds}
                    homeFeatureSheetVisible={homeFeatureIntroVisible}
                    onCompleteFeatureIntro={completeHomeFeatureIntro}
                    onOpenFeatureSettings={openHomeFeatureSettings}
                    onOpenChat={openChat}
                    previewMessageIndexes={displayedHomePreviewIndexes}
                    showHomeBriefingTour={homeFeatureIntroCompleted}
                    times={displayedHomeTimes}
                    unreadNewFileFlags={displayedHomeNewFileFlags}
                    unreadCounts={displayedHomeUnreadCounts}
                  />
                </div>
              </div>
              <div className="qq-inner-panel">
                <div className="qq-cropped-figma-screen">
                  {chatTransition ? (
                    <div className="qq-chat-panel-stage">
                      <div
                        className={`qq-chat-panel-track ${
                          chatTransition.phase === "enter" ? "is-enter" : ""
                        } ${
                          chatTransition.direction === "back" ? "is-back" : ""
                        }`}
                      >
                        {chatTransition.direction === "back" ? (
                          <>
                            <div className="qq-chat-panel-view">
                              {renderChatScreen(chatTransition.to)}
                            </div>
                            <div className="qq-chat-panel-view">
                              {renderChatScreen(chatTransition.from)}
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="qq-chat-panel-view">
                              {renderChatScreen(chatTransition.from)}
                            </div>
                            <div className="qq-chat-panel-view">
                              {renderChatScreen(chatTransition.to)}
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  ) : (
                    renderChatScreen(activeScreen ?? { id: currentChat })
                  )}
                </div>
                <button
                  aria-label={screenStack.length > 1 ? "返回上一页" : "返回 QQ 主页"}
                  className="qq-chat-back-hitbox"
                  disabled={startupDemoActive}
                  onClick={closeChat}
                  type="button"
                />
              </div>
            </div>
          </div>
          <div aria-hidden="true" className="qq-static-hardware">
            <div className="qq-static-notch" />
            <div className="qq-static-status">
              <div className="qq-static-time">22:41</div>
              <div className="qq-static-levels">
                <img alt="" className="h-[12.226px] w-[19.2px]" src={imgCellularConnection} />
                <img alt="" className="h-[12.328px] w-[17.142px]" src={imgWifi} />
                <img alt="" className="h-[13px] w-[27.328px]" src={imgFrame} />
              </div>
            </div>
          </div>
          {summaryFeedbackToast && (
            <div
              className={`summary-feedback-toast ${
                summaryFeedbackToast.action ? "has-action" : ""
              }`}
            >
              <span className="summary-feedback-toast-message">
                {summaryFeedbackToast.message}
              </span>
              {summaryFeedbackToast.action && (
                <button
                  className="summary-feedback-toast-action"
                  onClick={() => {
                    summaryFeedbackToast.action?.onClick?.();
                    dismissSummaryFeedbackToast();
                  }}
                  type="button"
                >
                  {summaryFeedbackToast.action.label}
                </button>
              )}
            </div>
          )}
          <ReminderToast
            reminder={activeDueReminder}
            onDismiss={() => handleCancelReminder(activeDueReminder?.blockId)}
            onDone={() => handleCompleteReminder(activeDueReminder?.blockId)}
            onSnooze={() => handleSnoozeReminder(activeDueReminder, "10m")}
            onView={() => openReminderSource(activeDueReminder)}
          />
        </div>
      </div>
    </main>
  );
}
