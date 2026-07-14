import { useState } from "react";

const GOLD_PENGUIN_ICON = "/figma-assets/q-liuyi/penguin-gold.png";
const RED_PENGUIN_ICON = "/figma-assets/q-liuyi/penguin-red.png";

const COMPARISONS = {
  basic: {
    figmaNodes: ["213:431", "213:676"],
    label: "普通用户",
    subtitle: "从每日限次到深度整理，解锁完整 Q留意能力",
    standardIcon: null,
    standardLabel: "普通用户",
    rows: [
      ["Q留意调用", "每日限次", "更多额度"],
      ["支持群数", "最近 3 个", "不限数量"],
      ["简报类型", "基础简报", "深度整理"],
      ["未读保留", "今日未读", "更多未读"],
    ],
    perks: [
      ["未读回看", false, true],
      ["偏好调整", false, true],
      ["生成回复", false, true],
      ["待办提醒", false, true],
      ["只看重点", false, true],
      ["皮肤与动作", false, true],
      ["多设备同步", false, true],
      ["多群未读聚合", false, true],
      ["连续未读提醒", false, true],
      ["专属 AI 形象", false, true],
      ["周报与月报", false, true],
    ],
  },
  qq: {
    figmaNodes: ["214:1392", "214:1788"],
    label: "QQ 会员",
    subtitle: "SVIP 在 QQ 会员权益上继续升级未读整理能力",
    standardIcon: RED_PENGUIN_ICON,
    standardLabel: "QQ 会员",
    rows: [
      ["Q留意调用", "提升额度", "更多额度"],
      ["支持群数", "更多群聊", "不限数量"],
      ["简报类型", "基础简报", "深度整理"],
      ["未读保留", "更多未读", "更多未读"],
    ],
    perks: [
      ["未读回看", true, true],
      ["偏好调整", true, true],
      ["生成回复", false, true],
      ["待办提醒", true, true],
      ["只看重点", true, true],
      ["皮肤与动作", true, true],
      ["多设备同步", true, true],
      ["多群未读聚合", false, true],
      ["连续未读提醒", false, true],
      ["专属 AI 形象", false, true],
      ["周报与月报", false, true],
    ],
  },
};

function AvailabilityMark({ enabled }) {
  return (
    <span
      aria-label={enabled ? "包含" : "不包含"}
      className={`q-member-check ${enabled ? "is-enabled" : ""}`}
    >
      {enabled ? "✓" : "—"}
    </span>
  );
}

export default function QLiuyiMemberBenefitsScreen({ onNavigate }) {
  const [comparisonId, setComparisonId] = useState("basic");
  const comparison = COMPARISONS[comparisonId];

  return (
    <div className="game-intern-root" data-name="Q留意会员权益">
      <div className="game-intern-phone">
        <div
          className="game-intern-screen q-liuyi-member-screen"
          data-figma-nodes={comparison.figmaNodes.join(",")}
        >
          <header className="q-member-nav">
            <button
              aria-label="返回 Q留意设置"
              className="q-member-nav-button"
              onClick={() => onNavigate?.("q-liuyi-settings")}
              type="button"
            >
              <img alt="" src="/figma-assets/q-liuyi/back.svg" />
            </button>
            <strong>解锁更多权益</strong>
            <span aria-hidden="true" className="q-member-nav-button" />
          </header>

          <main className="q-member-content">
            <section className="q-member-hero">
              <span className="q-member-hero-icon">
                <img alt="" src="/figma-assets/q-liuyi/spark.svg" />
              </span>
              <h1>升级SVIP解锁完整能力</h1>
              <p>深入记忆、长线追踪、专属形象</p>
            </section>

            <div className="q-member-segments" role="tablist" aria-label="会员权益对比">
              {Object.entries(COMPARISONS).map(([id, option]) => (
                <button
                  aria-selected={comparisonId === id}
                  className={comparisonId === id ? "is-active" : ""}
                  key={id}
                  onClick={() => setComparisonId(id)}
                  role="tab"
                  type="button"
                >
                  对比 {option.label}
                </button>
              ))}
            </div>

            <section className="q-member-table-card">
              <div className="q-member-table-head">
                <span>功能特权</span>
                <span>
                  {comparison.standardIcon && (
                    <img alt="" className="q-member-plan-icon" src={comparison.standardIcon} />
                  )}
                  {comparison.standardLabel}
                </span>
                <strong className="q-member-svip-heading">
                  <em>超级会员</em>
                  <span>
                    <img alt="" className="q-member-plan-icon" src={GOLD_PENGUIN_ICON} />
                    SVIP
                  </span>
                </strong>
              </div>

              <div className="q-member-table-body">
                {comparison.rows.map(([name, standard, svip]) => (
                  <div className="q-member-row" key={name}>
                    <span>{name}</span>
                    <span>{standard}</span>
                    <strong>{svip}</strong>
                  </div>
                ))}
                {comparison.perks.map(([name, standard, svip]) => (
                  <div className="q-member-row q-member-row-compact" key={name}>
                    <span>{name}</span>
                    <AvailabilityMark enabled={standard} />
                    <AvailabilityMark enabled={svip} />
                  </div>
                ))}
              </div>
            </section>

            <p className="q-member-note">{comparison.subtitle}</p>
          </main>

          <footer className="q-member-purchase-bar">
            <div>
              <span>SVIP 连续包月</span>
              <strong>
                ¥19
                <del>¥25</del>
                <em>/月</em>
              </strong>
            </div>
            <button type="button">立即开通 SVIP</button>
          </footer>
        </div>
      </div>
    </div>
  );
}
