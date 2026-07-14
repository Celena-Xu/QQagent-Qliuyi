import DataDrivenGroupChat from "../DataDrivenGroupChat";
import { contestMessages } from "../../data/contestChat";
import { getGroupChatTitle } from "../../data/groupChatContext";

const imgAvatar = "/figma-assets/2192b0b209b6a978ca137f08539f3308b0f8cbac.png";

export default function FigmaGroupContest({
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
      groupId="group-contest"
      messagePrefix="contest"
      messages={contestMessages}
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
      title={getGroupChatTitle("group-contest")}
    />
  );
}
