export default function AutoQaPopover({
  answer,
  fileActionLabel = "打开文件",
  isHeaderAnchored = false,
  isCondensed = false,
  isLoading = false,
  isPrivate = false,
  onDismiss,
  onOpenFile,
  onJump,
}) {
  return (
    <div
      className={`auto-qa-popover ${isCondensed ? "is-condensed" : ""} ${
        isLoading ? "is-loading" : ""
      } ${
        isHeaderAnchored ? "is-header-anchored" : ""
      } ${
        isPrivate ? "is-private" : ""
      }`}
    >
      {isLoading ? (
        <div className="auto-qa-popover-thinking">正在寻找答案......</div>
      ) : (
        <>
          <div className="auto-qa-popover-label">AI 根据聊天记录搜索生成</div>
          <div className="auto-qa-popover-answer">{answer}</div>
          {onOpenFile && (
            <button className="auto-qa-popover-file" onClick={onOpenFile} type="button">
              {fileActionLabel}
            </button>
          )}
          <div className="auto-qa-popover-actions">
            <button className="auto-qa-popover-link" onClick={onJump} type="button">
              定位原消息
            </button>
            <button className="auto-qa-popover-dismiss" onClick={onDismiss} type="button">
              忽略
            </button>
          </div>
        </>
      )}
    </div>
  );
}
