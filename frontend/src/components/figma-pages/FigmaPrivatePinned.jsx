import DataDrivenPrivateChat from "../DataDrivenPrivateChat";
import { recentChatThreads } from "../../data/chatRecords";

const imgAvatar = "/figma-assets/27c89de13f337d66732b51203fb2143f97a18200.png";
const imgUserAvatar = "/figma-assets/0d52ffc5910b9955f9a4f80cdcd4ef2f4f3380d4.png";

const thread = recentChatThreads.find((item) => item.id === "private-pinned");

export default function FigmaPrivatePinned({ demoMode, onOpenPrivateAgent }) {
  return (
    <DataDrivenPrivateChat
      avatar={imgAvatar}
      demoMode={demoMode}
      messages={thread?.messages ?? []}
      onOpenPrivateAgent={onOpenPrivateAgent}
      threadId="private-pinned"
      title={thread?.title ?? "Snapper"}
      userAvatar={imgUserAvatar}
    />
  );
}
