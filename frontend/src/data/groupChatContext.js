import { contestMessages } from "./contestChat.js";
import { dormMessages } from "./dormChat.js";
import { gameInternMessages } from "./gameInternChat.js";
import { hobbyMessages } from "./hobbyChat.js";
import { nightGameMessages } from "./nightGameChat.js";
import { demoSummaryBlocks } from "./summaryBlocks.js";
import {
  visibleGroupMessages,
  visibleSummaryBlocksForGroup,
} from "./groupVisibility.js";

export const groupChatMeta = {
  "group-contest": {
    title: "2026PCG AI产品大赛",
    messages: contestMessages,
  },
  "group-intern": {
    title: "FDU游戏实习/交流群",
    messages: gameInternMessages,
  },
  "group-close": {
    title: "602仙女聚集地",
    messages: dormMessages,
  },
  "group-hobby": {
    title: "登山同好社",
    messages: hobbyMessages,
  },
  "group-game": {
    title: "今晚开黑",
    messages: nightGameMessages,
  },
};

export function getGroupChatTitle(groupId) {
  return groupChatMeta[groupId]?.title ?? "群聊";
}

export function buildGroupChatContext(groupId) {
  const meta = groupChatMeta[groupId];

  if (!meta) {
    return "暂无当前群聊上下文。";
  }

  const visibleMessages = visibleGroupMessages(meta.messages);
  const visibleBlocks = visibleSummaryBlocksForGroup(
    demoSummaryBlocks.filter((block) => block.groupId === groupId),
    meta.messages,
  );

  const summaryText = visibleBlocks
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((block) =>
      [
        `- ${block.timeStart} - ${block.timeEnd}｜${block.title}`,
        `  摘要：${block.summary}`,
        `  触发：${block.triggers.map((trigger) => trigger.label).join("；") || "无"}`,
      ].join("\n"),
    )
    .join("\n");

  const transcript = visibleMessages
    .map((message) => {
      const stamp = message.date ? `${message.date} ${message.time}` : message.time;
      return `[${stamp}] ${message.sender}: ${message.text}`;
    })
    .join("\n");

  return [
    `当前群聊：${meta.title}`,
    `消息数量：${visibleMessages.length}`,
    "",
    "Q留意已识别的重点窗口：",
    summaryText || "暂无重点窗口。",
    "",
    "群聊原文：",
    transcript,
  ].join("\n");
}
