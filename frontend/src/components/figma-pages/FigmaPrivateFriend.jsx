import DataDrivenPrivateChat from "../DataDrivenPrivateChat";
import { recentChatThreads } from "../../data/chatRecords";

const imgAvatar = "/figma-assets/67cc11c4cc26e66384acd1335de621af4d788cad.png";
const imgUserAvatar = "/figma-assets/0d52ffc5910b9955f9a4f80cdcd4ef2f4f3380d4.png";

const thread = recentChatThreads.find((item) => item.id === "private-friend");

export default function FigmaPrivateFriend({ demoMode, onOpenPrivateAgent }) {
  return (
    <DataDrivenPrivateChat
      avatar={imgAvatar}
      demoMode={demoMode}
      messages={thread?.messages ?? []}
      onOpenPrivateAgent={onOpenPrivateAgent}
      threadId="private-friend"
      title={thread?.title ?? "Bread Cat"}
      userAvatar={imgUserAvatar}
    />
  );
}
