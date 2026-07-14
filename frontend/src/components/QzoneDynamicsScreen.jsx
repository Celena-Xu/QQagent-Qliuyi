import { useEffect, useMemo, useState } from "react";
import {
  buildQzoneShareMoments,
  checkDynamicDraftSafety,
  generateDynamicDraft,
  TONE_LABELS,
} from "../engine/dynamicMomentEngine";

const DEMO_FEED_ITEMS = [
  {
    id: "feed-snapper",
    author: "Snapper",
    time: "今天 14:20",
    text: "天气很好，适合出门觅食。",
    likes: 18,
    comments: 5,
  },
  {
    id: "feed-bread-cat",
    author: "Bread Cat",
    time: "今天 13:08",
    text: "今天的面包也很成功。",
    likes: 23,
    comments: 7,
  },
];

const DYNAMICS_ASSET_BASE = "/figma-assets/qzone/dynamics-mcp";
const HOME_USER_AVATAR = "/figma-assets/412271bd7600c4826a6bc9bee40a6fddc7e73b5f.png";

const HOME_FEED_AVATARS = {
  "Bread Cat": "/figma-assets/09ab1941366ab22a7cb0161a1bd4a706c24db417.png",
  Snapper: "/figma-assets/ee047123a0fdb467f8ca4e1558d20776182257fa.png",
};

const QUICK_ACTIONS = [
  ["say", "说说"],
  ["log", "日志"],
  ["album", "相册"],
  ["message", "留言"],
  ["more-menu", "更多"],
];

function typeLabel(type) {
  if (type === "achievement") return "成就记录";
  if (type === "activity") return "出行期待";
  return "日常分享";
}

function privateSourcePreview(moment) {
  if (moment.id === "moment-taiyaki-date") {
    return "Snapper：发现了新开的鲷鱼烧专门店 / Snapper：等你今天下课我们就去 / Snapper：四点我到教室楼下等你";
  }

  if (moment.id === "moment-cheese-bread") {
    return "Bread Cat：我今天吃到了一个超好吃的面包！ / Bread Cat：巧克力奶酪包 / Bread Cat：里面有冰淇淋 / Bread Cat：吃不完要放进冰箱哦！";
  }

  const messages = moment.privateThread?.messages ?? [];
  if (messages.length === 0) return "这条素材来自最近单聊里的日常片段。";

  return messages
    .slice(-8)
    .filter((message) => !message.text.startsWith("[图片]"))
    .slice(0, 4)
    .map((message) => `${message.sender}：${message.text}`)
    .join(" / ");
}

function sourcePreview(moment) {
  if (moment.sourceSummary) return moment.sourceSummary;
  return privateSourcePreview(moment);
}

function MomentCard({ moment, onOpen }) {
  return (
    <button className="qzone-moment-chip" onClick={() => onOpen(moment.id)} type="button">
      <span className="qzone-moment-type">{typeLabel(moment.type)}</span>
      <strong>{moment.title}</strong>
      <em>{moment.sourceLabel}</em>
      <b>生成</b>
    </button>
  );
}

function FeedCard({ item }) {
  return (
    <article className="qzone-feed-card">
      <div className="qzone-feed-head">
        <div className="qzone-feed-author">
          <div className="qzone-feed-avatar">
            <img alt="" src={HOME_FEED_AVATARS[item.author] ?? HOME_USER_AVATAR} />
          </div>
          <div>
            <strong>{item.author}</strong>
            <span>{item.time}</span>
          </div>
        </div>
        <button aria-label="更多动态操作" className="qzone-feed-more" type="button">
          <span />
          <span />
          <span />
        </button>
      </div>
      <p>{item.text}</p>
      <div className="qzone-feed-actions">
        <span>今天09:14</span>
        <span>赞 {item.likes}</span>
        <span>评论 {item.comments}</span>
      </div>
    </article>
  );
}

function DraftSheet({
  copied,
  draft,
  moment,
  onCheckSafety,
  onClose,
  onCopy,
  onOpenSource,
  onToneChange,
  safetyResult,
  tone,
}) {
  return (
    <div className="qzone-sheet-mask" onClick={onClose}>
      <section className="qzone-draft-sheet" onClick={(event) => event.stopPropagation()}>
        <div className="qzone-sheet-handle" />
        <div className="qzone-sheet-title-row">
          <div>
            <h2>Q留意 · 动态素材</h2>
            <p>{moment.sourceLabel}</p>
          </div>
          <button aria-label="关闭动态素材" onClick={onClose} type="button">
            ×
          </button>
        </div>

        <div className="qzone-source-box">
          <strong>{moment.title}</strong>
          <p>{sourcePreview(moment)}</p>
        </div>

        <div className="qzone-tone-row" aria-label="动态语气">
          {Object.entries(TONE_LABELS).map(([toneId, label]) => (
            <button
              className={tone === toneId ? "is-active" : ""}
              key={toneId}
              onClick={() => onToneChange(toneId)}
              type="button"
            >
              {label}
            </button>
          ))}
        </div>

        <div className="qzone-draft-box">
          <p>{draft}</p>
        </div>

        {safetyResult && (
          <div className={`qzone-safety-box ${safetyResult.ok ? "is-ok" : "is-warning"}`}>
            {safetyResult.text}
          </div>
        )}

        <div className="qzone-sheet-actions">
          <button onClick={onCheckSafety} type="button">
            检查是否适合公开
          </button>
          <button className="is-primary" onClick={onCopy} type="button">
            {copied ? "已放入动态草稿" : "复制到动态"}
          </button>
        </div>

        <button className="qzone-source-link" onClick={onOpenSource} type="button">
          查看素材来源
        </button>
      </section>
    </div>
  );
}

export default function QzoneDynamicsScreen({
  onBack,
  onNavigate,
  summaryBlocks = [],
}) {
  const moments = useMemo(
    () => buildQzoneShareMoments(summaryBlocks),
    [summaryBlocks],
  );
  const [activeMomentId, setActiveMomentId] = useState(null);
  const [tone, setTone] = useState("casual");
  const [safetyResult, setSafetyResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const activeMoment = moments.find((moment) => moment.id === activeMomentId);
  const draft = activeMoment ? generateDynamicDraft(activeMoment, tone) : "";

  useEffect(() => {
    if (!copied) return undefined;
    const timer = window.setTimeout(() => setCopied(false), 1400);
    return () => window.clearTimeout(timer);
  }, [copied]);

  function openMoment(momentId) {
    setActiveMomentId(momentId);
    setTone("casual");
    setSafetyResult(null);
    setCopied(false);
  }

  function closeSheet() {
    setActiveMomentId(null);
    setSafetyResult(null);
    setCopied(false);
  }

  function handleToneChange(nextTone) {
    setTone(nextTone);
    setSafetyResult(null);
    setCopied(false);
  }

  function checkSafety() {
    if (!activeMoment) return;
    setSafetyResult(checkDynamicDraftSafety(activeMoment, draft));
  }

  function openSource() {
    if (!activeMoment) return;

    if (activeMoment.sourceType === "group") {
      onNavigate?.("group-summary-timeline", {
        focusBlockId: activeMoment.sourceBlockIds?.[0],
        groupId: activeMoment.groupId,
      });
      return;
    }

    if (activeMoment.threadId) {
      onNavigate?.(activeMoment.threadId);
    }
  }

  return (
    <div className="game-intern-root" data-name="QQ动态">
      <div className="game-intern-phone">
        <div className="game-intern-screen qzone-screen">
          <header className="qzone-header">
            <button
              aria-label="从 QQ动态返回 QQ 主页"
              className="qzone-back-button"
              onClick={onBack}
              type="button"
            >
              <img alt="" src={`${DYNAMICS_ASSET_BASE}/back.svg`} />
            </button>
            <div className="qzone-header-actions">
              <button aria-label="动态通知" className="qzone-icon-button" type="button">
                <img alt="" src={`${DYNAMICS_ASSET_BASE}/bell.svg`} />
              </button>
              <button aria-label="动态设置" className="qzone-icon-button" type="button">
                <img alt="" src={`${DYNAMICS_ASSET_BASE}/settings.svg`} />
              </button>
            </div>
          </header>

          <section className="qzone-profile-hero">
            <div className="qzone-profile-avatar">
              <img alt="" src={HOME_USER_AVATAR} />
            </div>
            <div className="qzone-profile-copy">
              <h1>Cheese</h1>
              <p>访客总量 5.3万</p>
            </div>
          </section>

          <section className="qzone-quick-panel" aria-label="动态快捷入口">
            {QUICK_ACTIONS.map(([icon, label]) => (
              <button key={label} type="button">
                <img alt="" src={`${DYNAMICS_ASSET_BASE}/${icon}.svg`} />
                <span>{label}</span>
              </button>
            ))}
          </section>

          <section className="qzone-compose-bar">
            <button
              className="qzone-compose-text"
              onClick={() => moments[0] && openMoment(moments[0].id)}
              type="button"
            >
              分享新鲜事...
            </button>
            <button aria-label="添加照片" className="qzone-compose-tool" type="button">
              <img alt="" src={`${DYNAMICS_ASSET_BASE}/camera.svg`} />
            </button>
            <button
              aria-label="用 Q留意生成动态"
              className="qzone-compose-tool"
              onClick={() => moments[0] && openMoment(moments[0].id)}
              type="button"
            >
              <img alt="" src={`${DYNAMICS_ASSET_BASE}/magic.svg`} />
            </button>
          </section>

          <main className="qzone-content">
            <article className="qzone-feed-card qzone-ai-feed-card">
              <div className="qzone-feed-head">
                <div className="qzone-feed-author">
                  <div className="qzone-feed-avatar qzone-ai-avatar">
                    <img alt="" src="/figma-assets/q-liuyi/actions/spark-24.svg" />
                  </div>
                  <div>
                    <strong>Q留意</strong>
                    <span>刚刚整理了 {moments.length} 条动态素材</span>
                  </div>
                </div>
                <button aria-label="更多素材操作" className="qzone-feed-more" type="button">
                  <span />
                  <span />
                  <span />
                </button>
              </div>
              <p>聊天里的新鲜事已经整理好，可以选择一个素材直接生成动态文案。</p>
              <div className="qzone-moment-list">
                {moments.slice(0, 3).map((moment) => (
                  <MomentCard key={moment.id} moment={moment} onOpen={openMoment} />
                ))}
              </div>
              <div className="qzone-ai-footer">
                <span>已避开隐私信息</span>
                <button onClick={() => moments[0] && openMoment(moments[0].id)} type="button">
                  生成动态
                </button>
              </div>
            </article>

            {DEMO_FEED_ITEMS.map((item) => (
              <FeedCard item={item} key={item.id} />
            ))}
          </main>

          {activeMoment && (
            <DraftSheet
              copied={copied}
              draft={draft}
              moment={activeMoment}
              onCheckSafety={checkSafety}
              onClose={closeSheet}
              onCopy={() => setCopied(true)}
              onOpenSource={openSource}
              onToneChange={handleToneChange}
              safetyResult={safetyResult}
              tone={tone}
            />
          )}
        </div>
      </div>
    </div>
  );
}
