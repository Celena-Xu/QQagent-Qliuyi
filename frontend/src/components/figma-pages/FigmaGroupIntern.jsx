import DataDrivenGroupChat from "../DataDrivenGroupChat";
import { gameInternMessages } from "../../data/gameInternChat";
import { getGroupChatTitle } from "../../data/groupChatContext";

const img1 = "/figma-assets/542c144c49cb8b2f7b3bd1fc81a7fdbffcb2dae6.png";

export default function FigmaGroupIntern(props) {
  return (
    <DataDrivenGroupChat
      {...props}
      avatar={img1}
      groupId="group-intern"
      messagePrefix="game-intern"
      messages={gameInternMessages}
      title={getGroupChatTitle("group-intern")}
    />
  );
}
