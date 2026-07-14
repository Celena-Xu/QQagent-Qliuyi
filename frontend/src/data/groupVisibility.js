export function isOwnGroupMessage(message) {
  return message?.isMine === true || message?.sender === "我";
}

export function isGroupFileMessage(message) {
  return (
    message?.type === "file" ||
    /^\s*(\[上传文件\]|\[文件\])/.test(String(message?.text ?? ""))
  );
}

export function firstOwnGroupMessageIndex(messages = []) {
  const unreadStartIndex = messages.findIndex(
    (message) => (message?.date === "05-26" || !message?.date) && message?.time >= "17:00",
  );
  const searchStart = unreadStartIndex === -1 ? 0 : unreadStartIndex;
  const relativeIndex = messages.slice(searchStart).findIndex(isOwnGroupMessage);
  return relativeIndex === -1 ? -1 : searchStart + relativeIndex;
}

export function visibleGroupMessages(messages = []) {
  const cutoffIndex = firstOwnGroupMessageIndex(messages);
  return cutoffIndex === -1 ? messages : messages.slice(0, cutoffIndex);
}

function messageTime(message) {
  if (!message) return "";
  return message.date ? `${message.date} ${message.time}` : message.time;
}

function triggerTypeForTail(messages, start, end, sourceTriggers = []) {
  const visibleTriggers = sourceTriggers.filter((trigger) => {
    const index = Number(trigger.messageIdx);
    return Number.isFinite(index) && index >= start && index <= end;
  });
  const text = messages
    .slice(start, end + 1)
    .map((message) => `${message.sender} ${message.text}`)
    .join(" ");

  if (visibleTriggers.some((trigger) => trigger.type === "at-me") || /@我/.test(text)) {
    return "at-me";
  }
  if (visibleTriggers.some((trigger) => trigger.type === "file-upload") || /\[上传文件\]|\[文件\]/.test(text)) {
    return "file-upload";
  }
  if (/截止|deadline|之前|提交|汇报|预演|周[一二三四五六日]|明天|后天/.test(text)) {
    return "ddl-mention";
  }
  if (/集合|出发|几点|时间|五排|开局|继续|约/.test(text)) {
    return "schedule";
  }
  return "quiet-window";
}

function scoreForTail(triggerType) {
  if (triggerType === "at-me") return 95;
  if (triggerType === "ddl-mention") return 90;
  if (triggerType === "file-upload") return 86;
  if (triggerType === "schedule") return 82;
  return 42;
}

function priorityForTail(score) {
  if (score >= 90) return "high";
  if (score >= 80) return "medium";
  return "low";
}

function titleForTail({ groupName, lastMessage, triggerType }) {
  if (triggerType === "at-me") {
    return `${lastMessage.sender} @我等待回复`;
  }
  if (triggerType === "ddl-mention") {
    return "最新截止提醒";
  }
  if (triggerType === "file-upload") {
    return "最新文件提醒";
  }
  if (triggerType === "schedule") {
    return "最新约定已收束";
  }
  return `${groupName}最新讨论`;
}

function summaryForTail({ count, lastMessage, triggerType }) {
  const cleanText = String(lastMessage.text ?? "").replace(/^@我\s*/, "").trim();
  if (triggerType === "at-me") {
    return `${lastMessage.sender}提到你：${cleanText}`;
  }
  return `${count}条新消息已静默，最后是${lastMessage.sender}：${cleanText}`;
}

function tailSummaryBlock({ blocks, end, groupId, groupName, messages, start }) {
  if (start > end) return null;
  if (
    groupId === "group-contest" ||
    groupId === "group-intern" ||
    groupId === "group-close" ||
    groupId === "group-hobby" ||
    groupId === "group-game"
  ) return null;

  const sourceBlock = blocks.find((block) => {
    const [blockStart = 0, blockEnd = -1] = block.messageRange ?? [];
    return blockStart <= end && blockEnd >= start;
  });
  const sourceTriggers = sourceBlock?.triggers ?? [];
  const lastMessage = messages[end];
  const triggerType = triggerTypeForTail(messages, start, end, sourceTriggers);
  const score = scoreForTail(triggerType);

  const hasSourceOrder = sourceBlock && sourceBlock.order != null;

  return {
    id: `${groupId}__visible-tail-${start}-${end}`,
    groupId,
    groupName,
    timeStart: messageTime(messages[start]),
    timeEnd: messageTime(lastMessage),
    triggerType,
    priority: priorityForTail(score),
    score,
    ...(hasSourceOrder ? { order: sourceBlock.order + 0.5 } : {}),
    title: titleForTail({ groupName, lastMessage, triggerType }),
    summary: summaryForTail({
      count: end - start + 1,
      lastMessage,
      triggerType,
    }),
    messageRange: [start, end],
    triggers: sourceTriggers.filter((trigger) => {
      const index = Number(trigger.messageIdx);
      return Number.isFinite(index) && index >= start && index <= end;
    }),
    read: false,
  };
}

export function visibleSummaryBlocksForGroup(blocks = [], messages = []) {
  const visibleMessages = visibleGroupMessages(messages);
  if (visibleMessages.length === 0) return [];

  const visibleEnd = visibleMessages.length - 1;
  const visibleBlocks = blocks.filter((block) => {
    const [, end = -1] = block.messageRange ?? [];
    return end <= visibleEnd;
  });
  const lastCoveredEnd = visibleBlocks.reduce((max, block) => {
    const [, end = -1] = block.messageRange ?? [];
    return Math.max(max, end);
  }, -1);

  if (lastCoveredEnd >= visibleEnd) return visibleBlocks;

  const groupId = blocks[0]?.groupId ?? "group";
  const groupName = blocks[0]?.groupName ?? "群聊";
  const tailBlock = tailSummaryBlock({
    blocks,
    end: visibleEnd,
    groupId,
    groupName,
    messages: visibleMessages,
    start: lastCoveredEnd + 1,
  });

  return tailBlock ? [...visibleBlocks, tailBlock] : visibleBlocks;
}

export function visibleSummaryBlocks(blocks = [], messagesByGroup = {}) {
  const blocksByGroup = new Map();

  for (const block of blocks) {
    const groupBlocks = blocksByGroup.get(block.groupId) ?? [];
    groupBlocks.push(block);
    blocksByGroup.set(block.groupId, groupBlocks);
  }

  return [...blocksByGroup.entries()].flatMap(([groupId, groupBlocks]) => {
    const messages = messagesByGroup[groupId];
    if (!messages) return groupBlocks;
    return visibleSummaryBlocksForGroup(groupBlocks, messages);
  });
}
