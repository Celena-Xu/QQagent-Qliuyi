import { useRef } from "react";

const SUMMARY_POINTS = [
  <>
    Q留意默认关闭，需你<strong>主动授权</strong>；
  </>,
  <>
    Q留意仅在<strong>授权范围</strong>内读取聊天内容；
  </>,
  <>聊天内容仅用于简报、问答与偏好学习；</>,
  <>
    可<strong>随时关闭</strong>、调整范围或清除偏好；
  </>,
  <>首页简报可关闭或仅显示数量。</>,
];

const SECTIONS = [
  {
    id: "scope",
    title: "适用范围",
    paragraphs: [
      "本指引适用于 QQ 内的 Q留意相关功能，包括开屏简报、群聊和单聊重点整理、摘要块时间线、聊天问答、稍后提醒、待办整理、点赞点踩反馈、偏好学习和 Q留意设置等功能。",
      "本指引是对 QQ 现有隐私保护规则的补充。若本指引未说明的事项，仍适用 QQ 相关隐私保护规则。",
    ],
  },
  {
    id: "processed-info",
    title: "我们会处理哪些信息",
    paragraphs: [
      "为向你提供 Q留意服务，我们会在你开启并授权后，按照最小必要原则处理与功能相关的信息。",
      "可能处理的信息包括：",
    ],
    bullets: [
      "授权会话中的未读消息内容、消息时间、发送人昵称和消息位置；",
      "是否有人提到你、@ 你，或明确需要你回复；",
      "聊天中出现的约局、活动、报名、投票、截止时间、文件、链接等信息；",
      "你对摘要块、问答结果和提醒建议的点赞、点踩、跳过、关闭等反馈；",
      "你主动设置的关注偏好，例如优先留意某些群、话题、文件、活动或 DDL；",
      "为保障功能运行所需的基础日志、错误日志和必要的安全记录。",
    ],
  },
  {
    id: "chat-records",
    title: "我们如何使用聊天记录",
    paragraphs: [
      "Q留意处理聊天记录，是为了帮助你从大量未读消息中更快找到重要内容。",
      "我们可能将授权范围内的聊天记录用于：",
    ],
    bullets: [
      "生成开屏简报，帮助你快速了解哪些会话值得先看；",
      "生成群聊或单聊摘要块，按时间线整理重点信息；",
      "回答你关于当前会话或未读消息的问题；",
      "识别约局、待办、DDL、报名、文件等事项，并在你确认后设置提醒；",
      "提供“查看原消息”入口，帮助你回到上下文核对信息。",
    ],
    after: [
      "Q留意不会在未授权的会话中生成简报、问答或提醒。你关闭 Q留意后，我们将停止继续为你生成新的 Q留意内容。",
    ],
  },
  {
    id: "personalization",
    title: "我们如何使用个性化学习",
    paragraphs: [
      "为了让简报更贴合你的关注重点，Q留意可能根据你的反馈和设置进行个性化学习。",
      "例如：",
    ],
    bullets: [
      "如果你经常点赞“实习岗位”“面试经验”等内容，Q留意可能在相关群聊中更优先展示此类信息；",
      "如果你点踩“闲聊晚安”“表情包刷屏”等内容，Q留意会减少类似内容的提醒；",
      "如果你将某个群设置为“优先看”，该群的重要摘要可能会更靠前；",
      "如果你认为 AI 理解错误，可以通过点踩原因告诉 Q留意，后续排序和提醒会相应调整。",
    ],
    after: [
      "你可以在“Q留意设置—学习偏好”中查看、修改或清除相关偏好，也可以关闭基于反馈的自动学习。",
    ],
  },
  {
    id: "home-preview",
    title: "首页简报预览如何展示",
    paragraphs: [
      "为了让你打开 QQ 后不必立刻点进每个聊天窗口，Q留意可能在 QQ 首页展示轻量的开屏简报入口。",
      "首页简报入口可能展示：",
    ],
    bullets: [
      "简报更新时间，例如“更新至22:41”；",
      "未读消息范围，例如“113条未读”；",
      "重点类型数量，例如“1条提到你”“2个新话题”“1场约局”；",
      "少量简短摘要，例如“Agent研讨会明晚8点”“JD汇总已上传”。",
    ],
    after: [
      "为了减少隐私暴露，首页入口会尽量使用概括性表达，不展示大段原始聊天内容。你可以在设置中关闭首页简报预览，或改为仅显示数量，不展示具体摘要。",
    ],
  },
  {
    id: "storage-security",
    title: "我们如何保存和保护信息",
    paragraphs: [
      "为实现 Q留意功能，我们可能保存已生成的简报、摘要块、提醒事项、偏好设置和必要的功能日志。",
      "保存期限会以实现服务目的所必需的最短时间为原则。例如：",
    ],
    bullets: [
      "基础简报仅在一定时间内保留，便于你回看；",
      "稍后提醒会保留至提醒完成，或由你主动删除；",
      "偏好设置会保留至你主动修改、清除或关闭相关功能；",
      "法律法规另有规定的，我们会按照相关规定处理。",
    ],
    after: [
      "我们会采取合理安全措施保护你的信息，包括加密传输、访问控制、权限隔离、安全审计和异常行为监测等，防止信息泄露、丢失、误用或未经授权访问。",
    ],
  },
  {
    id: "manage-auth",
    title: "你如何管理授权和偏好",
    paragraphs: ["你可以在“Q留意设置”中管理以下内容："],
    bullets: [
      "开启或关闭 Q留意；",
      "调整 Q留意可读取和整理的会话范围；",
      "关闭某个群聊、单聊或动态中的 Q留意能力；",
      "删除或清空历史简报；",
      "查看、修改或删除稍后提醒；",
      "查看、修改或清除学习偏好；",
      "关闭首页简报预览，或改为仅显示数量；",
      "撤回对 Q留意相关功能的授权。",
    ],
    after: [
      "当你关闭 Q留意或撤回授权后，Q留意将不再继续处理相关会话内容，也不会继续生成新的简报、问答和提醒。",
    ],
  },
  {
    id: "minor-protection",
    title: "未成年人保护",
    paragraphs: [
      "若你是未成年人，请在监护人的指导和同意下使用 Q留意。",
      "如果你是未成年人的监护人，并对被监护人使用 Q留意或相关信息处理存在疑问，可以通过 QQ 的帮助与反馈入口联系我们。",
      "我们会按照适用法律法规，对未成年人个人信息采取更严格的保护措施。",
    ],
  },
  {
    id: "updates-contact",
    title: "指引更新与联系我们",
    paragraphs: [
      "我们可能会根据产品功能、法律法规或隐私保护要求的变化，适时更新本指引。",
      "若更新涉及你的重要权益，我们会通过页面提示、弹窗、站内通知或其他适当方式提醒你。",
      "如果你对 Q留意的隐私保护、授权范围、信息管理或本指引内容有疑问，可以通过以下方式联系我们：",
    ],
    bullets: [
      "QQ 内“Q留意设置—隐私与授权”；",
      "QQ 的“帮助与反馈”入口；",
      "QQ 官方提供的其他隐私反馈渠道。",
    ],
  },
];

function Header({ onBack }) {
  return (
    <header className="q-liuyi-privacy-nav">
      <button
        aria-label="返回"
        className="q-liuyi-privacy-nav-button"
        onClick={onBack}
        type="button"
      >
        <img alt="" src="/figma-assets/q-liuyi/back.svg" />
      </button>
      <h1>《Q留意隐私保护指引》</h1>
      <span className="q-liuyi-privacy-nav-spacer" />
    </header>
  );
}

function HeroCard() {
  return (
    <section className="q-liuyi-privacy-hero">
      <div className="q-liuyi-privacy-hero-icon">
        <img alt="" src="/figma-assets/q-liuyi/spark.svg" />
      </div>
      <div className="q-liuyi-privacy-hero-copy">
        <h2>Q留意如何保护你的聊天隐私</h2>
        <p>
          Q留意仅在你开启并授权后，在授权范围内读取相关会话内容，用于生成简报、问答、提醒和偏好学习。你可以随时关闭或调整授权范围。
        </p>
      </div>
    </section>
  );
}

function SummaryCard() {
  return (
    <section className="q-liuyi-privacy-card q-liuyi-privacy-summary">
      <h2>你需要重点了解</h2>
      <ul>
        {SUMMARY_POINTS.map((point, index) => (
          <li key={index}>
            <span className="q-liuyi-privacy-check">✓</span>
            <span>{point}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function TOC({ contentRef }) {
  function scrollToSection(id) {
    const container = contentRef.current;
    const target = container?.querySelector(`#privacy-${id}`);
    if (!container || !target) return;

    let targetTop = target.offsetTop;
    let offsetParent = target.offsetParent;

    while (offsetParent && offsetParent !== container) {
      targetTop += offsetParent.offsetTop;
      offsetParent = offsetParent.offsetParent;
    }

    container.scrollTo({
      behavior: "smooth",
      top: Math.max(0, targetTop - 104),
    });
  }

  return (
    <section className="q-liuyi-privacy-card q-liuyi-privacy-toc">
      <h2>目录</h2>
      <div>
        {SECTIONS.map((section) => (
          <button
            key={section.id}
            onClick={() => scrollToSection(section.id)}
            type="button"
          >
            <span>{section.title}</span>
            <span aria-hidden="true">›</span>
          </button>
        ))}
      </div>
    </section>
  );
}

function Section({ section, index }) {
  return (
    <section className="q-liuyi-privacy-section" id={`privacy-${section.id}`}>
      <h2>
        {index + 1}. {section.title}
      </h2>
      {section.paragraphs?.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      {section.bullets && (
        <ul>
          {section.bullets.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      {section.after?.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
    </section>
  );
}

function BottomActions({ onBack }) {
  return (
    <div className="q-liuyi-privacy-bottom-actions">
      <button className="q-liuyi-privacy-secondary" onClick={onBack} type="button">
        返回
      </button>
      <button className="q-liuyi-privacy-primary" onClick={onBack} type="button">
        我已了解
      </button>
    </div>
  );
}

export function QLiuyiPrivacyGuideContent({ compact = false, onBack }) {
  const contentRef = useRef(null);

  return (
    <div className={compact ? "q-liuyi-privacy-screen is-compact" : "q-liuyi-privacy-screen"}>
      <Header onBack={onBack} />
      <main className="q-liuyi-privacy-content" ref={contentRef}>
        <HeroCard />
        <div className="q-liuyi-privacy-dates">
          <span>更新日期：2026年5月23日</span>
          <span>生效日期：2026年5月23日</span>
        </div>
        <SummaryCard />
        <TOC contentRef={contentRef} />
        <div className="q-liuyi-privacy-sections">
          {SECTIONS.map((section, index) => (
            <Section index={index} key={section.id} section={section} />
          ))}
        </div>
      </main>
      <BottomActions onBack={onBack} />
    </div>
  );
}

export default function QLiuyiPrivacyGuideScreen({ onBack }) {
  return (
    <div className="game-intern-root" data-name="Q留意隐私保护指引">
      <div className="game-intern-phone">
        <QLiuyiPrivacyGuideContent onBack={onBack} />
      </div>
    </div>
  );
}
