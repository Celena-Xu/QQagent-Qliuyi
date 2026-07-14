import DataDrivenGroupChat from "../DataDrivenGroupChat";
import { dormMessages } from "../../data/dormChat";
import { getGroupChatTitle } from "../../data/groupChatContext";

const imgAvatar = "/figma-assets/2d99d49d31fca45f701a3286ccc841698475671d.png";

export default function FigmaGroupClose({
  scrollToMessageId,
  activeBlockId,
  deferTourUntilSummaryClose,
  demoMode,
  remindersByBlockId,
  summaryBlocks = [],
  summarySheetAutoOpenDelayMs,
  summarySheetInitialMode,
  summarySheetInitialHeight,
  summarySheetInitiallyOpen,
  summarySheetAutoOpenReady,
  summarySheetSkipOpenAnimation,
  unreadSummaryBlocks = [],
  persistedReadBlockIds,
  onPersistBlockRead,
  onCancelReminder,
  onMarkRead,
  onScheduleReminder,
  onShowToast,
  onSummaryFeedback,
  onOpenGroupAgent,
}) {
  return (
    <DataDrivenGroupChat
      activeBlockId={activeBlockId}
      avatar={imgAvatar}
      deferTourUntilSummaryClose={deferTourUntilSummaryClose}
      demoMode={demoMode}
      groupId="group-close"
      messagePrefix="dorm"
      messages={dormMessages}
      remindersByBlockId={remindersByBlockId}
      onCancelReminder={onCancelReminder}
      onMarkRead={onMarkRead}
      onScheduleReminder={onScheduleReminder}
      onShowToast={onShowToast}
      onSummaryFeedback={onSummaryFeedback}
      onOpenGroupAgent={onOpenGroupAgent}
      scrollToMessageId={scrollToMessageId}
      summaryBlocks={summaryBlocks}
      summarySheetAutoOpenDelayMs={summarySheetAutoOpenDelayMs}
      summarySheetInitialMode={summarySheetInitialMode}
      summarySheetInitialHeight={summarySheetInitialHeight}
      summarySheetInitiallyOpen={summarySheetInitiallyOpen}
      summarySheetAutoOpenReady={summarySheetAutoOpenReady}
      summarySheetSkipOpenAnimation={summarySheetSkipOpenAnimation}
      unreadSummaryBlocks={unreadSummaryBlocks}
      persistedReadBlockIds={persistedReadBlockIds}
      onPersistBlockRead={onPersistBlockRead}
      title={getGroupChatTitle("group-close")}
    />
  );
}
