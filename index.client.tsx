import type { PluginClientContext } from "@getpaseo/plugin/client";
import { CompanionSidebar } from "./client/companion-sidebar";
import { messages } from "./client/i18n";
import { CompanionSettingsScreen } from "./client/settings-screen";

export default function contribute(client: PluginClientContext) {
  const removeSidebar = client.addSidebarHeaderItem({
    id: "companion",
    title: messages.message("sidebar.title"),
    Component: CompanionSidebar,
  });

  const removeSettings = client.addSettingsScreen({
    id: "companion",
    title: messages.message("settings.title"),
    icon: "Sparkles",
    Component: CompanionSettingsScreen,
  });

  return () => {
    removeSettings();
    removeSidebar();
  };
}
