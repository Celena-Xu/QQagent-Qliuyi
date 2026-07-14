export const HOME_BRIEFING_TOUR_ID = "home-briefing";
export const RADAR_BRIEF_TOUR_ID = "radar-brief";
export const SUMMARY_LIST_TOUR_ID = "summary-list";
export const GROUP_SUMMARY_SHEET_TOUR_ID = "group-summary-sheet";
export const PRIVATE_SPECIAL_ATTENTION_RECORDS_TOUR_ID =
  "private-special-attention-records";

const seenTourIds = new Set();

export function hasTourBeenSeen(tourId) {
  return seenTourIds.has(tourId);
}

export function markTourSeen(tourId) {
  seenTourIds.add(tourId);
}
