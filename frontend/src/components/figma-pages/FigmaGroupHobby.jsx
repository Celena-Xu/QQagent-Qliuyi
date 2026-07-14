import DataDrivenGroupChat from "../DataDrivenGroupChat";
import { hobbyMessages } from "../../data/hobbyChat";
import { getGroupChatTitle } from "../../data/groupChatContext";

const imgAvatar = "/figma-assets/1833caf4aceda6468d97f192c448a5c13daafc98.png";

export default function FigmaGroupHobby({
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
      groupId="group-hobby"
      messagePrefix="hobby"
      messages={hobbyMessages}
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
      title={getGroupChatTitle("group-hobby")}
    />
  );
}
