import DataDrivenGroupChat from "../DataDrivenGroupChat";
import { nightGameMessages } from "../../data/nightGameChat";
import { getGroupChatTitle } from "../../data/groupChatContext";

const imgAvatar = "/figma-assets/5a3b5f5d61d1cd8c38203b738eaef2bb16ba68f9.png";

export default function FigmaGroupGame({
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
      groupId="group-game"
      messagePrefix="night-game"
      messages={nightGameMessages}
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
      title={getGroupChatTitle("group-game")}
    />
  );
}
