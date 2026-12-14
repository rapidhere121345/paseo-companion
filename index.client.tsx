import type { PluginClientContext } from "@getpaseo/plugin/client";
import { CompanionChatFooter } from "./client/companion-sidebar";
import { messages } from "./client/i18n";
import { CompanionSettingsScreen } from "./client/settings-screen";

type ClientWithChatFooter = PluginClientContext & {
  addChatFooterItem?: (contribution: {
    id: string;
    Component: typeof CompanionChatFooter;
  }) => () => void;
};

export default function contribute(client: PluginClientContext) {
  const addChatFooter = (client as ClientWithChatFooter).addChatFooterItem;
  const removeChatFooter =
    typeof addChatFooter === "function"
      ? addChatFooter({
          id: "companion",
          Component: CompanionChatFooter,
        })
      : () => {};

  const removeSettings = client.addSettingsScreen({
    id: "companion",
    title: messages.message("settings.title"),
    icon: "Sparkles",
    Component: CompanionSettingsScreen,
  });

  return () => {
    removeSettings();
    removeChatFooter();
  };
}
