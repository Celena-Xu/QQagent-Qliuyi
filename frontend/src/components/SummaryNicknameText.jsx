import { contestMessages } from "../data/contestChat";
import { dormMessages } from "../data/dormChat";
import { gameInternMessages } from "../data/gameInternChat";
import { hobbyMessages } from "../data/hobbyChat";
import { nightGameMessages } from "../data/nightGameChat";

const GROUP_MESSAGES_BY_ID = {
  "group-close": dormMessages,
  "group-contest": contestMessages,
  "group-game": nightGameMessages,
  "group-hobby": hobbyMessages,
  "group-intern": gameInternMessages,
};

const MIN_NICKNAME_LENGTH = 2;
const OMITTED_NICKNAMES = new Set(["我", "所有人", "全体"]);
const TAIL_ALIAS_SENDERS = new Set(["大赛官助", "背包客老张"]);

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function addNickname(names, value) {
  const name = String(value ?? "").trim();
  if (name.length < MIN_NICKNAME_LENGTH || OMITTED_NICKNAMES.has(name)) return;
  names.add(name);
}

function nicknamesForMessages(messages = []) {
  const names = new Set();

  for (const message of messages) {
    const sender = message.sender;
    addNickname(names, sender);

    const [, shortName] = String(sender ?? "").split(/[-－—]/);
    addNickname(names, shortName);

    if (TAIL_ALIAS_SENDERS.has(sender)) {
      addNickname(names, sender.slice(-2));
    }
  }

  return [...names].sort((a, b) => b.length - a.length);
}

const GROUP_NICKNAMES_BY_ID = Object.fromEntries(
  Object.entries(GROUP_MESSAGES_BY_ID).map(([groupId, messages]) => [
    groupId,
    nicknamesForMessages(messages),
  ]),
);

const ALL_NICKNAMES = [
  ...new Set(Object.values(GROUP_NICKNAMES_BY_ID).flat()),
].sort((a, b) => b.length - a.length);

function nicknamePatternForGroup(groupId) {
  const nicknames = GROUP_NICKNAMES_BY_ID[groupId] ?? ALL_NICKNAMES;
  if (nicknames.length === 0) return null;
  return new RegExp(`(${nicknames.map(escapeRegExp).join("|")})`, "g");
}

export default function SummaryNicknameText({ groupId, text }) {
  const value = String(text ?? "");
  if (!value) return null;

  const pattern = nicknamePatternForGroup(groupId);
  if (!pattern) return value;

  const parts = value.split(pattern).filter((part) => part !== "");
  if (parts.length <= 1) return value;

  const nicknames = GROUP_NICKNAMES_BY_ID[groupId] ?? ALL_NICKNAMES;
  const nicknameSet = new Set(nicknames);

  return parts.map((part, index) =>
    nicknameSet.has(part) ? (
      <span className="summary-nickname-token" key={`${part}-${index}`}>
        {part}
      </span>
    ) : (
      <span key={`${part}-${index}`}>{part}</span>
    ),
  );
}
