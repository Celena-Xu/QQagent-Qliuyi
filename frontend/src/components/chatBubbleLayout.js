const MAX_BUBBLE_WIDTH = 248;
const MIN_BUBBLE_WIDTH = 76;
const SIDE_PADDING_WIDTH = 24;
const MAX_LINE_UNITS = 15.4;
const UNIT_WIDTH = 15.4;

function characterUnits(character) {
  if (/\s/.test(character)) {
    return 0.35;
  }

  if (/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3040-\u30ff\uff00-\uffef]/u.test(character)) {
    return 1;
  }

  if (/[A-Z0-9]/.test(character)) {
    return 0.72;
  }

  if (/[a-z]/.test(character)) {
    return 0.56;
  }

  return 0.48;
}

function lineUnits(line) {
  return [...line].reduce((total, character) => total + characterUnits(character), 0);
}

export function getChatBubbleStyle(text) {
  const content = String(text ?? "");
  const maxUnits = Math.max(...content.split("\n").map(lineUnits), 0);

  if (maxUnits <= MAX_LINE_UNITS) {
    return undefined;
  }

  const lineCount = Math.ceil(maxUnits / MAX_LINE_UNITS);
  const unitsPerLine = Math.ceil(maxUnits / lineCount);
  const width = Math.min(
    MAX_BUBBLE_WIDTH,
    Math.max(MIN_BUBBLE_WIDTH, Math.round(unitsPerLine * UNIT_WIDTH + SIDE_PADDING_WIDTH)),
  );

  return { "--game-intern-bubble-max-width": `${width}px` };
}
