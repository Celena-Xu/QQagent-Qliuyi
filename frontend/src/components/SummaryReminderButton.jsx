import { useEffect, useRef, useState } from "react";
import {
  formatReminderTime,
  reminderPresetsForBlock,
} from "../engine/reminderEngine";

export default function SummaryReminderButton({
  block,
  className = "",
  reminder,
  onCancelReminder,
  onScheduleReminder,
}) {
  const wrapRef = useRef(null);
  const [open, setOpen] = useState(false);
  const isScheduled = reminder?.status === "scheduled";

  useEffect(() => {
    if (!open) return undefined;

    function handleOutsideCapture(event) {
      if (wrapRef.current?.contains(event.target)) return;
      event.stopPropagation();
      event.preventDefault();
    }

    function handleClickCapture(event) {
      if (wrapRef.current?.contains(event.target)) return;
      event.stopPropagation();
      event.preventDefault();
      setOpen(false);
    }

    document.addEventListener("pointerdown", handleOutsideCapture, true);
    document.addEventListener("mousedown", handleOutsideCapture, true);
    document.addEventListener("click", handleClickCapture, true);
    return () => {
      document.removeEventListener("pointerdown", handleOutsideCapture, true);
      document.removeEventListener("mousedown", handleOutsideCapture, true);
      document.removeEventListener("click", handleClickCapture, true);
    };
  }, [open]);

  if (isScheduled) {
    return (
      <button
        className={`summary-reminder-button is-active ${className}`}
        onClick={(event) => {
          event.stopPropagation();
          onCancelReminder?.(block.id);
        }}
        type="button"
      >
        <span className="summary-reminder-icon" aria-hidden="true">
          ⏰
        </span>
        <span>已设提醒：{formatReminderTime(reminder.remindAt)}</span>
      </button>
    );
  }

  return (
    <div className={`summary-reminder-wrap ${open ? "is-menu-open" : ""} ${className}`} ref={wrapRef}>
      <button
        className="summary-reminder-button"
        onClick={(event) => {
          event.stopPropagation();
          setOpen((current) => !current);
        }}
        type="button"
      >
        <span className="summary-reminder-icon" aria-hidden="true">
          ⏰
        </span>
        <span>稍后提醒</span>
      </button>

      {open && (
        <div className="summary-reminder-menu" onClick={(event) => event.stopPropagation()}>
          {reminderPresetsForBlock(block).map((preset) => (
            <button
              key={preset.id}
              onClick={(event) => {
                event.stopPropagation();
                if (preset.id === "custom") return;
                onScheduleReminder?.(block, preset.id);
                setOpen(false);
              }}
              type="button"
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
