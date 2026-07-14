let groupEntryTourSeen = false;

export function getInitialGroupTourStep() {
  return groupEntryTourSeen ? null : "entry-agent";
}

export function markGroupTourSeen() {
  groupEntryTourSeen = true;
}
