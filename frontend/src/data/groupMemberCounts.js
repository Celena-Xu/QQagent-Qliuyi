export const GROUP_MEMBER_COUNTS = {
  "group-close": 6,
  "group-contest": 986,
  "group-game": 30,
  "group-hobby": 368,
  "group-intern": 856,
};

export function getGroupMemberCount(groupId) {
  return GROUP_MEMBER_COUNTS[groupId] ?? 0;
}
