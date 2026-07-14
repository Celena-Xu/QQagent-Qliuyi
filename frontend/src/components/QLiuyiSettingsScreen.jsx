import { useEffect, useState } from "react";

import {
  DEFAULT_Q_LIUYI_SETTINGS,
  Q_LIUYI_SCOPE_GROUPS,
  SCAN_MODE_OPTIONS,
  isQLiuyiActive,
} from "../engine/qLiuyiSettings";

const FILE_DEADLINE_TRIGGER_TYPES = [
  "file-upload",
  "ddl-mention",
  "signup",
  "id-collection",
];

const ACTIVITY_TRIGGER_TYPES = ["schedule", "vote"];

const GROUP_AVATAR_IMAGES = {
  "group-contest": "/figma-assets/5d8135c4897ff26cf1366325582f7dfc2df3d7de.png",
  "group-intern": "/figma-assets/542c144c49cb8b2f7b3bd1fc81a7fdbffcb2dae6.png",
  "group-close": "/figma-assets/d82016c610f7e6398cb7be655f6a965de2212d3e.png",
  "group-hobby": "/figma-assets/ba9a49f3f254a21e4ddfc95412f3eb570946c1f4.png",
  "group-game": "/figma-assets/a6ba91d9e1ca3c49f4c450662cd3bb64eb4c633b.png",
  "group-fdu-freshmen-2025": "/figma-assets/q-liuyi/session-avatars/fdu-freshmen-2025.png",
  "group-switch-friends": "/figma-assets/q-liuyi/session-avatars/switch-game-friends.png",
  "group-jiaofu-english": "/figma-assets/q-liuyi/session-avatars/jiaofu-minfen-english.png",
  "group-fukufuku-family": "/figma-assets/q-liuyi/session-avatars/fukufuku-family.png",
  "group-drtc-repair": "/figma-assets/q-liuyi/session-avatars/drtc-repair-road.png",
  "group-grade-five-three": "/figma-assets/q-liuyi/session-avatars/grade-five-class-three.jpg",
};

const PRIVATE_AVATAR_IMAGES = {
  "private-pinned": "/figma-assets/27c89de13f337d66732b51203fb2143f97a18200.png",
};

const SETTINGS_PAGE_TRANSITION_MS = 420;

function mergeCategory(settings, category, checked) {
  return {
    ...settings,
    enabledCategories: {
      ...settings.enabledCategories,
      [category]: checked,
    },
  };
}

function mergeTriggerTypes(settings, triggerTypes, checked) {
  return {
    ...settings,
    enabledTriggerTypes: {
      ...settings.enabledTriggerTypes,
      ...Object.fromEntries(triggerTypes.map((type) => [type, checked])),
    },
  };
}

function SettingChoice({ active, description, disabled = false, onClick, tag, title }) {
  return (
    <button
      className={`q-liuyi-setting-choice ${active ? "is-active" : ""}`}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      <span>
        <strong>
          {title}
          {tag && <em className="q-liuyi-setting-choice-tag">{tag}</em>}
        </strong>
        <em>{description}</em>
      </span>
      <b>{active ? "✓" : ""}</b>
    </button>
  );
}

function SettingToggle({ checked, compact = false, description, disabled = false, onChange, title }) {
  return (
    <div
      className={`q-liuyi-setting-toggle-row ${compact ? "is-compact" : ""} ${
        disabled ? "is-disabled" : ""
      }`}
    >
      <span>
        <strong>{title}</strong>
        {description && <em>{description}</em>}
      </span>
      <label className="q-liuyi-switch">
        <input
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange?.(event.target.checked)}
          type="checkbox"
        />
        <span />
      </label>
    </div>
  );
}

function SettingsListLink({ className = "", disabled = false, onClick, title }) {
  return (
    <button
      className={`q-liuyi-settings-link-row ${className}`.trim()}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      <strong>{title}</strong>
      <span aria-hidden="true">›</span>
    </button>
  );
}

function GroupScopeRow({ checked, group, onChange }) {
  return (
    <div className="q-liuyi-scope-row">
      <img alt="" className="q-liuyi-scope-avatar" src={GROUP_AVATAR_IMAGES[group.id]} />
      <strong>{group.name}</strong>
      <label className="q-liuyi-switch">
        <input
          checked={checked}
          onChange={(event) => onChange?.(group.id, event.target.checked)}
          type="checkbox"
        />
        <span />
      </label>
    </div>
  );
}

export default function QLiuyiSettingsScreen({
  settings = DEFAULT_Q_LIUYI_SETTINGS,
  onChangeSettings,
  onClearPreferences,
  onNavigate,
}) {
  const [activePage, setActivePage] = useState("settings");
  const [pageTransition, setPageTransition] = useState(null);
  const [settingsScrollTop, setSettingsScrollTop] = useState(0);
  const [allGroupsOpen, setAllGroupsOpen] = useState(false);
  const [specialAttentionDeleteNoticeVisible, setSpecialAttentionDeleteNoticeVisible] =
    useState(false);
  const active = isQLiuyiActive(settings);
  const qLiuyiClosed = !active;
  const briefingClosed = settings.briefingEnabled === false;
  const downstreamSettingsDisabled = qLiuyiClosed || briefingClosed;
  const enabledGroupIds = settings.enabledGroupIds ?? [];
  const enabledGroups = Q_LIUYI_SCOPE_GROUPS.filter((group) => enabledGroupIds.includes(group.id));
  const scopeGroupsByEnabled = Q_LIUYI_SCOPE_GROUPS.slice().sort((firstGroup, secondGroup) => {
    const firstEnabled = enabledGroupIds.includes(firstGroup.id);
    const secondEnabled = enabledGroupIds.includes(secondGroup.id);
    if (firstEnabled === secondEnabled) return 0;
    return firstEnabled ? 1 : -1;
  });
  const fileDeadlineEnabled = FILE_DEADLINE_TRIGGER_TYPES.every(
    (type) => settings.enabledTriggerTypes?.[type] !== false,
  );

  function update(patch) {
    onChangeSettings?.((current) => ({
      ...current,
      ...patch,
    }));
  }

  function updateSettings(updater) {
    onChangeSettings?.(updater);
  }

  function setGroupEnabled(groupId, checked) {
    updateSettings((current) => {
      const currentIds = current.enabledGroupIds ?? [];
      const nextIds = checked
        ? Array.from(new Set([...currentIds, groupId]))
        : currentIds.filter((id) => id !== groupId);

      return {
        ...current,
        enabledGroupIds: Q_LIUYI_SCOPE_GROUPS
          .map((group) => group.id)
          .filter((id) => nextIds.includes(id)),
      };
    });
  }

  function navigateSettingsPage(nextPage) {
    if (nextPage === activePage || pageTransition) return;

    const currentSettingsScrollTop =
      activePage === "settings"
        ? (document.querySelector(".game-intern-phone > .q-liuyi-settings-screen .q-liuyi-settings-content")
            ?.scrollTop ?? 0)
        : settingsScrollTop;

    if (activePage === "settings") {
      setSettingsScrollTop(currentSettingsScrollTop);
    }

    setPageTransition({
      direction: nextPage === "settings" ? "back" : "forward",
      from: activePage,
      key: `${activePage}-${nextPage}-${Date.now()}`,
      phase: "ready",
      settingsScrollTop: currentSettingsScrollTop,
      to: nextPage,
    });
  }

  useEffect(() => {
    if (pageTransition?.phase !== "ready") return undefined;

    const frame = window.requestAnimationFrame(() => {
      if (pageTransition.settingsScrollTop > 0) {
        const settingsContent = document.querySelector(
          ".q-liuyi-settings-page-view:first-child .q-liuyi-settings-content",
        );
        if (settingsContent) settingsContent.scrollTop = pageTransition.settingsScrollTop;
      }

      setPageTransition((current) =>
        current?.key === pageTransition.key
          ? { ...current, phase: "enter" }
          : current,
      );
    });

    return () => window.cancelAnimationFrame(frame);
  }, [pageTransition?.key, pageTransition?.phase, pageTransition?.settingsScrollTop]);

  useEffect(() => {
    if (pageTransition?.phase !== "enter") return undefined;

    const timer = window.setTimeout(() => {
      setActivePage(pageTransition.to);
      setPageTransition((current) =>
        current?.key === pageTransition.key ? null : current,
      );
    }, SETTINGS_PAGE_TRANSITION_MS + 80);

    return () => window.clearTimeout(timer);
  }, [pageTransition?.key, pageTransition?.phase, pageTransition?.to]);

  useEffect(() => {
    if (pageTransition || activePage !== "settings" || settingsScrollTop <= 0) return undefined;

    const frame = window.requestAnimationFrame(() => {
      const settingsContent = document.querySelector(
        ".game-intern-phone > .q-liuyi-settings-screen .q-liuyi-settings-content",
      );
      if (settingsContent) settingsContent.scrollTop = settingsScrollTop;
    });

    return () => window.cancelAnimationFrame(frame);
  }, [activePage, pageTransition, settingsScrollTop]);

  useEffect(() => {
    if (!specialAttentionDeleteNoticeVisible) return undefined;

    const timer = window.setTimeout(() => {
      setSpecialAttentionDeleteNoticeVisible(false);
    }, 2200);

    return () => window.clearTimeout(timer);
  }, [specialAttentionDeleteNoticeVisible]);

  function renderScopePage() {
    return (
      <div className="game-intern-screen q-liuyi-settings-screen">
            <header className="q-radar-nav">
              <button
                aria-label="返回 Q留意设置"
                className="q-radar-nav-button"
                onClick={() => navigateSettingsPage("settings")}
                type="button"
              >
                <img alt="" src="/figma-assets/q-liuyi/back.svg" />
              </button>

              <div className="q-radar-brand">
                <span className="q-radar-brand-icon">
                  <img alt="" src="/figma-assets/q-liuyi/spark.svg" />
                </span>
                <span>会话范围</span>
              </div>

              <span className="q-radar-nav-button" aria-hidden="true" />
            </header>

            <main className="q-liuyi-settings-content q-liuyi-scope-content">
              <div className="q-liuyi-scope-search" aria-label="搜索群聊">
                <img alt="" aria-hidden="true" src="/figma-assets/0d2b4021d54747b7abee87d6e82898535626a422.svg" />
                <em>搜索群聊</em>
              </div>

              <section className="q-liuyi-settings-section q-liuyi-scope-section">
                <h3>已开启简报整理</h3>
                {enabledGroups.map((group) => (
                  <GroupScopeRow
                    checked
                    group={group}
                    key={group.id}
                    onChange={setGroupEnabled}
                  />
                ))}
              </section>

              <section className="q-liuyi-settings-section q-liuyi-scope-section">
                <button
                  className={`q-liuyi-scope-collapse ${allGroupsOpen ? "is-open" : ""}`}
                  onClick={() => setAllGroupsOpen((current) => !current)}
                  type="button"
                >
                  <h3>全部群聊</h3>
                  <img alt="" aria-hidden="true" src="/figma-assets/q-liuyi/chevron-down.svg" />
                </button>
                {allGroupsOpen && (
                  <div className="q-liuyi-scope-all-list">
                    {scopeGroupsByEnabled.map((group) => (
                      <GroupScopeRow
                        checked={enabledGroupIds.includes(group.id)}
                        group={group}
                        key={group.id}
                        onChange={setGroupEnabled}
                      />
                    ))}
                  </div>
                )}
              </section>

              <p className="q-liuyi-scope-footnote">
                开启Q留意则默认来自私聊的「特别留意」将在简报中展示，你可以在「Q留意·设置」界面的「特别留意管理」中进行管理。当前页面仅可选择需要开启简报整理功能的群聊
              </p>
            </main>
      </div>
    );
  }

  function renderSpecialAttentionPage() {
    return (
      <div className="game-intern-screen q-liuyi-settings-screen">
            <header className="q-radar-nav">
              <button
                aria-label="返回 Q留意设置"
                className="q-radar-nav-button"
                onClick={() => navigateSettingsPage("settings")}
                type="button"
              >
                <img alt="" src="/figma-assets/q-liuyi/back.svg" />
              </button>

              <div className="q-radar-brand">
                <span className="q-radar-brand-icon">
                  <img alt="" src="/figma-assets/q-liuyi/spark.svg" />
                </span>
                <span>特别留意管理</span>
              </div>

              <span className="q-radar-nav-button" aria-hidden="true" />
            </header>

            <main className="q-liuyi-settings-content q-liuyi-special-attention-content">
              <section className="q-liuyi-settings-section q-liuyi-special-attention-section">
                <h3>已为你特别留意的内容</h3>
                <article className="q-liuyi-special-attention-card">
                  <div className="q-liuyi-special-attention-main">
                    <div className="q-liuyi-special-attention-group">
                      <img
                        alt=""
                        className="q-liuyi-scope-avatar"
                        src={PRIVATE_AVATAR_IMAGES["private-pinned"]}
                      />
                      <div className="q-liuyi-special-attention-copy">
                        <strong>Snapper</strong>
                        <div className="q-liuyi-special-attention-lines">
                          <p>
                            <span>期末考试安排</span>
                            <button
                              aria-label="删除期末考试安排特别留意记录"
                              className="q-liuyi-special-attention-delete"
                              onClick={() => setSpecialAttentionDeleteNoticeVisible(true)}
                              type="button"
                            >
                              ×
                            </button>
                          </p>
                          <p>
                            <span>出行安排</span>
                            <button
                              aria-label="删除出行安排特别留意记录"
                              className="q-liuyi-special-attention-delete"
                              onClick={() => setSpecialAttentionDeleteNoticeVisible(true)}
                              type="button"
                            >
                              ×
                            </button>
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
                <article className="q-liuyi-special-attention-card">
                  <div className="q-liuyi-special-attention-main">
                    <div className="q-liuyi-special-attention-group">
                      <img
                        alt=""
                        className="q-liuyi-scope-avatar"
                        src={GROUP_AVATAR_IMAGES["group-intern"]}
                      />
                      <div className="q-liuyi-special-attention-copy">
                        <strong>FDU游戏实习/交流群</strong>
                        <p>
                          <span>产品策划相关实习JD</span>
                          <button
                            aria-label="删除产品策划相关实习JD特别留意记录"
                            className="q-liuyi-special-attention-delete"
                            onClick={() => setSpecialAttentionDeleteNoticeVisible(true)}
                            type="button"
                          >
                            ×
                          </button>
                        </p>
                      </div>
                    </div>
                  </div>
                </article>
              </section>
            </main>
            {specialAttentionDeleteNoticeVisible && (
              <div
                className="summary-feedback-toast q-liuyi-special-attention-toast"
                role="status"
              >
                <span className="summary-feedback-toast-message">
                  为了演示效果，demo中暂不支持删除特别留意记录哦～
                </span>
              </div>
            )}
      </div>
    );
  }

  function renderSettingsPage() {
    return (
      <div className="game-intern-screen q-liuyi-settings-screen">
          <header className="q-radar-nav">
            <button
              aria-label="返回 Q留意简报"
              className="q-radar-nav-button"
              onClick={() => onNavigate?.("radar")}
              type="button"
            >
              <img alt="" src="/figma-assets/q-liuyi/back.svg" />
            </button>

            <div className="q-radar-brand">
              <span className="q-radar-brand-icon">
                <img alt="" src="/figma-assets/q-liuyi/spark.svg" />
              </span>
              <span>Q留意 · 设置</span>
            </div>

            <span className="q-radar-nav-button" aria-hidden="true" />
          </header>

          <main className="q-liuyi-settings-content">
            <section className="q-liuyi-settings-top-card">
              <div className="q-liuyi-settings-status-card">
                <div>
                  <h2>{active ? "Q留意已开启" : "Q留意已关闭"}</h2>
                  <small>
                    {active
                      ? "仅你可见·正在留意重要消息"
                      : "仅你可见·停止留意重要消息"}
                  </small>
                </div>
                <label className="q-liuyi-switch">
                  <input
                    checked={settings.enabled}
                    onChange={(event) =>
                      update({
                        enabled: event.target.checked,
                        pausedUntil: null,
                      })
                    }
                    type="checkbox"
                  />
                  <span />
                </label>
              </div>
              <div
                className={`q-liuyi-settings-simple-row ${
                  qLiuyiClosed ? "is-disabled" : ""
                }`}
              >
                <strong>开屏简报</strong>
                <label className="q-liuyi-switch">
                  <input
                    checked={settings.briefingEnabled !== false}
                    disabled={qLiuyiClosed}
                    onChange={(event) => update({ briefingEnabled: event.target.checked })}
                    type="checkbox"
                  />
                  <span />
                </label>
              </div>
              <SettingsListLink
                disabled={downstreamSettingsDisabled}
                onClick={() => navigateSettingsPage("scope")}
                title="会话范围"
              />
            </section>

            <section
              className={`q-liuyi-settings-section ${
                downstreamSettingsDisabled ? "is-disabled" : ""
              }`}
            >
              <h3>留意模式</h3>
              {SCAN_MODE_OPTIONS.map((option) => (
                <SettingChoice
                  active={settings.scanMode === option.id}
                  description={option.description}
                  disabled={downstreamSettingsDisabled}
                  key={option.id}
                  onClick={() => update({ scanMode: option.id })}
                  tag={option.tag}
                  title={option.label}
                />
              ))}
            </section>

            <section
              className={`q-liuyi-settings-section ${
                downstreamSettingsDisabled ? "is-disabled" : ""
              }`}
            >
              <h3>重点类型</h3>
              <SettingToggle
                checked={settings.enabledCategories?.mention !== false}
                compact
                disabled={downstreamSettingsDisabled}
                onChange={(checked) =>
                  updateSettings((current) =>
                    mergeTriggerTypes(mergeCategory(current, "mention", checked), ["at-me"], checked),
                  )
                }
                title="@我和提到你"
              />
              <SettingToggle
                checked={fileDeadlineEnabled}
                compact
                disabled={downstreamSettingsDisabled}
                onChange={(checked) =>
                  updateSettings((current) =>
                    mergeTriggerTypes(current, FILE_DEADLINE_TRIGGER_TYPES, checked),
                  )
                }
                title="文件 / DDL / 提交"
              />
              <SettingToggle
                checked={settings.enabledCategories?.activity !== false}
                compact
                disabled={downstreamSettingsDisabled}
                onChange={(checked) =>
                  updateSettings((current) =>
                    mergeTriggerTypes(
                      mergeCategory(current, "activity", checked),
                      ACTIVITY_TRIGGER_TYPES,
                      checked,
                    ),
                  )
                }
                title="活动 / 约局 / 投票"
              />
              <SettingToggle
                checked={settings.enabledCategories?.topic !== false}
                compact
                disabled={downstreamSettingsDisabled}
                onChange={(checked) =>
                  updateSettings((current) => mergeCategory(current, "topic", checked))
                }
                title="新话题总结"
              />
            </section>

            <section
              className={`q-liuyi-settings-section ${
                downstreamSettingsDisabled ? "is-disabled" : ""
              }`}
            >
              <h3>个性化偏好</h3>
              <SettingToggle
                checked={settings.personalizationEnabled}
                description="结合你过往的点赞/点踩记录调整当前未读简报排序，让你更感兴趣的内容更早出现"
                disabled={downstreamSettingsDisabled}
                onChange={(checked) => update({ personalizationEnabled: checked })}
                title="根据点赞/点踩调整简报"
              />
              <SettingsListLink
                className="q-liuyi-special-attention-link"
                disabled={qLiuyiClosed}
                onClick={() => navigateSettingsPage("special-attention")}
                title="特别留意管理"
              />
              <button
                className="q-liuyi-settings-danger-button"
                disabled={qLiuyiClosed}
                onClick={onClearPreferences}
                type="button"
              >
                清空偏好记录
              </button>
            </section>

            <section className="q-liuyi-member-card">
              <div>
                <h3>更多会员权益</h3>
                <p>
                  更多群聊留意、未读深度整理、回复草稿和
                  <br />
                  群聊周报，更有专属皮肤与动作等你解锁
                </p>
              </div>
              <button onClick={() => onNavigate?.("q-liuyi-member-benefits")} type="button">
                查看
              </button>
            </section>
          </main>
      </div>
    );
  }

  function renderPage(page) {
    if (page === "scope") return renderScopePage();
    if (page === "special-attention") return renderSpecialAttentionPage();
    return renderSettingsPage();
  }

  const pageName =
    activePage === "scope"
      ? "会话范围"
      : activePage === "special-attention"
        ? "特别留意管理"
        : "Q留意设置";

  return (
    <div className="game-intern-root" data-name={pageName}>
      <div className="game-intern-phone">
        {pageTransition ? (
          <div className="q-liuyi-settings-page-stage">
            <div
              className={`q-liuyi-settings-page-track ${
                pageTransition.phase === "enter" ? "is-enter" : ""
              } ${pageTransition.direction === "back" ? "is-back" : ""}`}
            >
              {pageTransition.direction === "back" ? (
                <>
                  <div className="q-liuyi-settings-page-view">
                    {renderPage(pageTransition.to)}
                  </div>
                  <div className="q-liuyi-settings-page-view">
                    {renderPage(pageTransition.from)}
                  </div>
                </>
              ) : (
                <>
                  <div className="q-liuyi-settings-page-view">
                    {renderPage(pageTransition.from)}
                  </div>
                  <div className="q-liuyi-settings-page-view">
                    {renderPage(pageTransition.to)}
                  </div>
                </>
              )}
            </div>
          </div>
        ) : (
          renderPage(activePage)
        )}
      </div>
    </div>
  );
}
