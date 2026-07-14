import { useEffect, useRef, useState } from "react";
import {
  FEEDBACK_OPTIONS,
  normalizeFeedbackRecord,
} from "../engine/summaryFeedbackOptions";
import {
  getSummaryBlockCategory,
  isSummaryBlockQImportant,
} from "../engine/summaryEngine";

const SUMMARY_ICON_LIKE = "/figma-assets/q-liuyi/summary/like.svg";
const SUMMARY_ICON_DISLIKE = "/figma-assets/q-liuyi/summary/dislike.svg";

export default function SummaryFeedbackMenu({ block, feedback, onFeedback }) {
  const menuRef = useRef(null);
  const [openType, setOpenType] = useState(null);
  const activeRecord = normalizeFeedbackRecord(feedback);
  const activeValue = activeRecord?.value;
  const isMentionCard =
    getSummaryBlockCategory(block) === "mention" && isSummaryBlockQImportant(block);

  useEffect(() => {
    if (!openType) return undefined;

    function handleOutsideCapture(event) {
      if (menuRef.current?.contains(event.target)) return;
      event.stopPropagation();
      event.preventDefault();
    }

    function handleOutsideClickCapture(event) {
      if (menuRef.current?.contains(event.target)) return;
      event.stopPropagation();
      event.preventDefault();
      setOpenType(null);
    }

    document.addEventListener("pointerdown", handleOutsideCapture, true);
    document.addEventListener("mousedown", handleOutsideCapture, true);
    document.addEventListener("click", handleOutsideClickCapture, true);
    return () => {
      document.removeEventListener("pointerdown", handleOutsideCapture, true);
      document.removeEventListener("mousedown", handleOutsideCapture, true);
      document.removeEventListener("click", handleOutsideClickCapture, true);
    };
  }, [openType]);

  if (isMentionCard) return null;

  function submitFeedback(option, value) {
    onFeedback?.({
      value,
      reason: option.reason,
      scope: option.scope,
      createdAt: Date.now(),
    });
    setOpenType(null);
  }

  function toggleMenu(event, type) {
    event.stopPropagation();
    if (activeValue === type && activeRecord) {
      onFeedback?.(activeRecord);
      setOpenType(null);
      return;
    }

    setOpenType((current) => (current === type ? null : type));
  }

  return (
    <div
      className="summary-feedback-menu"
      onClick={(event) => event.stopPropagation()}
      ref={menuRef}
    >
      <div className="summary-feedback-actions">
        <button
          aria-label="说明为什么有用"
          className={`summary-feedback-button ${activeValue === "positive" ? "is-active" : ""}`}
          onClick={(event) => toggleMenu(event, "positive")}
          type="button"
        >
          <img alt="" src={SUMMARY_ICON_LIKE} />
        </button>
        <button
          aria-label="说明为什么不想看"
          className={`summary-feedback-button ${activeValue === "negative" ? "is-active" : ""}`}
          onClick={(event) => toggleMenu(event, "negative")}
          type="button"
        >
          <img alt="" src={SUMMARY_ICON_DISLIKE} />
        </button>
      </div>

      {openType && (
        <div className={`summary-feedback-popover is-${openType}`}>
          <div className="summary-feedback-popover-title">
            {openType === "positive" ? "为什么有用？" : "为什么不想看？"}
          </div>
          {FEEDBACK_OPTIONS[openType].map((option) => (
            <button
              className="summary-feedback-option"
              key={option.reason}
              onClick={(event) => {
                event.stopPropagation();
                submitFeedback(option, openType);
              }}
              type="button"
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
