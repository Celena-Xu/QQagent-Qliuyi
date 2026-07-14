import { useLayoutEffect, useRef, useState } from "react";

const SUMMARY_EXPAND_BUTTON_GAP = 8;

let measureCanvas = null;

function measureTextWidth(text, font) {
  if (typeof document === "undefined") return String(text ?? "").length * 12;
  measureCanvas ??= document.createElement("canvas");
  const context = measureCanvas.getContext("2d");
  if (!context) return String(text ?? "").length * 12;
  context.font = font;
  return context.measureText(String(text ?? "")).width;
}

function fitTextToWidth(text, width, font) {
  const characters = Array.from(String(text ?? ""));
  let low = 0;
  let high = characters.length;

  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    const candidate = characters.slice(0, mid).join("");
    if (measureTextWidth(candidate, font) <= width) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }

  return characters.slice(0, low).join("");
}

function splitSummaryText(text, firstLineWidth, secondLineWidth, font) {
  const value = String(text ?? "");
  const firstLine = fitTextToWidth(value, firstLineWidth, font).trimEnd();
  const rest = value.slice(firstLine.length).trimStart();
  if (!rest) return { firstLine, secondLine: "" };

  const ellipsis = "...";
  const visibleSecondLine = fitTextToWidth(
    rest,
    Math.max(0, secondLineWidth - measureTextWidth(ellipsis, font)),
    font,
  ).trimEnd();
  const secondLine =
    visibleSecondLine.length < rest.length
      ? `${visibleSecondLine}${ellipsis}`
      : visibleSecondLine;

  return { firstLine, secondLine };
}

export default function TwoLineExpandableSummary({
  buttonLabel,
  className = "",
  onToggle,
  renderText,
  text,
}) {
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const [lines, setLines] = useState(() => ({
    firstLine: String(text ?? ""),
    secondLine: "",
  }));

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const buttonWidth = buttonRef.current?.offsetWidth ?? 56;
    const computed = window.getComputedStyle(root);
    const font =
      computed.font ||
      `${computed.fontWeight} ${computed.fontSize} ${computed.fontFamily}`;
    const rootWidth = root.clientWidth;
    const secondLineWidth = Math.max(
      0,
      rootWidth - buttonWidth - SUMMARY_EXPAND_BUTTON_GAP,
    );

    setLines(splitSummaryText(text, rootWidth, secondLineWidth, font));
  }, [text, buttonLabel]);

  return (
    <div className={`${className} is-collapsed-layout`} ref={rootRef}>
      <span className="summary-collapsed-line">
        {renderText(lines.firstLine)}
      </span>
      <span className="summary-collapsed-line-row">
        <span className="summary-collapsed-line summary-collapsed-second-line">
          {renderText(lines.secondLine)}
        </span>
        <button
          className="summary-expand-button"
          onClick={onToggle}
          ref={buttonRef}
          type="button"
        >
          {buttonLabel}
        </button>
      </span>
    </div>
  );
}
