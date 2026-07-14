import { recentChatThreads } from "../data/chatRecords";
import { qzoneShareMomentSeeds } from "../data/qzoneShareMoments";

export const TONE_LABELS = {
  cute: "可爱版",
  short: "简短版",
  casual: "朋友圈感",
  formal: "正式记录版",
};

function findPrivateThread(threadId) {
  return recentChatThreads.find((thread) => thread.id === threadId) ?? null;
}

function sourceBlockTitle(block) {
  return block?.headline ?? block?.title ?? "聊天重点";
}

function sourceBlockSummary(block) {
  return block?.summary ?? block?.brief ?? block?.fullSummary ?? "";
}

function compactSourceSummary(blocks) {
  return blocks
    .map((block) => `${sourceBlockTitle(block)}：${sourceBlockSummary(block)}`)
    .filter(Boolean)
    .join("\n");
}

export function buildQzoneShareMoments(summaryBlocks = []) {
  const blocksById = new Map(summaryBlocks.map((block) => [block.id, block]));

  return qzoneShareMomentSeeds.map((seed) => {
    const sourceBlocks = (seed.sourceBlockIds ?? [])
      .map((blockId) => blocksById.get(blockId))
      .filter(Boolean);
    const privateThread = seed.threadId ? findPrivateThread(seed.threadId) : null;

    return {
      ...seed,
      privateThread,
      sourceBlocks,
      sourceSummary: compactSourceSummary(sourceBlocks),
    };
  });
}

export function generateDynamicDraft(moment, tone = "casual") {
  if (!moment) return "";

  if (moment.id === "moment-contest-demo") {
    const drafts = {
      cute:
        "这几天和队友一起肝 QQ 场景下的 AI 小工具，终于快到提交前夜啦。虽然还有好多细节想打磨，但看到 Demo 跑起来的一刻真的有点开心猫～",
      short: "AI 产品创意大赛 Demo 终于跑起来了，提交前夜继续打磨细节。",
      casual:
        "这几天一直在和队友打磨一个 QQ 场景下的 AI 小工具。到提交前夜才发现，原来把一个 Demo 从想法做到能跑起来，真的会很有成就感。",
      formal:
        "近期和队友完成了一个面向 QQ 社交场景的 AI 产品 Demo。接下来会继续优化交互细节和展示流程，准备完成初赛提交。",
    };
    return drafts[tone] ?? drafts.casual;
  }

  if (moment.id === "moment-huangshan-trip") {
    const drafts = {
      cute:
        "黄山五日计划逐渐成型！投票、路线、分工、攻略全部安排上了。已经开始期待日出和云海了，希望这次不要被雨衣支配猫～",
      short: "黄山五日行程基本定啦，期待日出、云海和一路上的风景。",
      casual:
        "登山同好社的黄山五日行程终于整理得差不多了。从地点投票到路线分工，再到攻略文件，感觉一次旅行就是在群聊里慢慢长出来的。",
      formal:
        "黄山五日行程已基本确定，路线、分工和攻略文件也陆续整理完成。期待这次出行能够顺利进行。",
    };
    return drafts[tone] ?? drafts.casual;
  }

  if (moment.id === "moment-xingmeijian-trip") {
    const drafts = {
      cute:
        "周六杏梅尖小队集合成功！杜鹃花、山风、朋友和一点点期待都打包好了。希望天气乖一点，大家一起顺顺利利上山猫～",
      short: "周六杏梅尖登山计划定啦，期待山风、杜鹃花和朋友们的一路同行。",
      casual:
        "杏梅尖周六登山计划终于定下来了。路线、装备和同行的人都确认得差不多了，已经开始期待山里的风和路上的聊天。",
      formal:
        "本周六的杏梅尖登山计划已基本确定，路线与必要准备事项也已完成确认。希望这次出行顺利，也记录一下出发前的期待。",
    };
    return drafts[tone] ?? drafts.casual;
  }

  if (moment.id === "moment-taiyaki-date") {
    const drafts = {
      cute:
        "今天有人发现了新开的鲷鱼烧店，还说下课后来接我。天气很好，鲷鱼烧也很好，今天是值得期待的一天猫～",
      short: "今天下课后去吃新开的鲷鱼烧，期待！",
      casual:
        "今天被安利了一家新开的鲷鱼烧店，据说地铁很快就能到。下课后去试试，感觉会是很可爱的一顿晚饭。",
      formal: "今天计划去尝试一家新开的鲷鱼烧店，顺便记录一下普通但开心的日常。",
    };
    return drafts[tone] ?? drafts.casual;
  }

  if (moment.id === "moment-cheese-bread") {
    const drafts = {
      cute:
        "今天收到巧克力奶酪包投喂！名字听起来就很适合我，而且里面还有冰淇淋。被面包猫精准拿捏了猫～",
      short: "今日幸福：收到巧克力奶酪包投喂。",
      casual:
        "朋友说带了一个巧克力奶酪包给我，甚至里面还有冰淇淋。感觉今天的小确幸已经提前到账了。",
      formal: "今天收到朋友带来的巧克力奶酪包，记录一下这份可爱的日常投喂。",
    };
    return drafts[tone] ?? drafts.casual;
  }

  return `想分享一下：${moment.title}`;
}

export function checkDynamicDraftSafety(moment, draft) {
  const text = String(draft ?? "");
  const hardRiskPattern = /[0-9]{11}|身份证|token|api\s*key|secret/i;
  const softRiskPattern = /提交链接|报名链接|群文件|下载链接|宿舍|教室|具体位置/i;
  const warnings = [...(moment?.privacyNotes ?? [])];

  if (softRiskPattern.test(text)) {
    warnings.unshift("文案里可能包含不适合公开的信息，建议改写或删除");
  }

  const ok = !hardRiskPattern.test(text);

  return {
    ok,
    text: ok
      ? `Q留意已检查：已避开 ${warnings.slice(0, 3).join("、")}。`
      : "Q留意已检查：文案里可能有敏感信息，建议删除后再发布。",
    warnings,
  };
}
