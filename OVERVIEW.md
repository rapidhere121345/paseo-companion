Paseo Companion is a desktop pet for Paseo chats. Whale Girl, Claude Girl, or Gemini Girl shows when your coding agent is working, needs approval, or has finished a turn. Each chat follows its own agent.

## How the pet responds

While the agent works, the character switches to a thinking pose. A permission request or unread error takes priority, so you can tell when to return to the chat. When a foreground turn finishes successfully, the character cheers for two seconds. Cancelled and failed turns do not trigger a cheer.

Tap the character for a brief reaction. Every sixth tap that triggers a reaction brings up the cheer pose. The portrait stays still between expressions.

## Where does the character appear?

- **Desktop and web**, including mobile browsers, place the character inside the message box by default. Wave follows the top edge and changes color with agent status. Switch to Snow, turn effects off, or disable Compact layout to move the character to the chat footer. If the editor layout is unsupported, the character falls back to the footer.
- **Native iOS and Android apps** show the character at the lower right of the last message. It scrolls away as you read earlier replies. These apps omit editor effects and the Compact layout switch.

## Setup and live preview

Use Paseo 0.21.0 or later on both the host and the client. Enable the plugin on the host that runs your agent. No extra account, API key, or external tool is required.

Open **Settings → Plugins → Paseo Companion**. Pick a character and one of four sizes. The default is Large, with Wave on desktop and web. Preview Idle, Running, Approval, and Done without starting a task. Settings are saved per device. You can turn off blinking or completion cheers. Reduced motion pauses blinking and animated effects.

## What data does the plugin use?

The plugin reads host connectivity and agent status from Paseo. On desktop and web, it measures the editor and responds to input events without reading the text. For cheers, the host sends an event ID, time, and agent ID over the existing Paseo connection. Only a matching conversation in the foreground shows the cheer.

The plugin does not read prompts, replies, tool output, or workspace files. It sends no data to external services and makes no model calls.
