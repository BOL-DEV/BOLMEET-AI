export interface SlackPostResult {
  success: boolean;
  channel: string;
  isMock: boolean;
  error?: string;
}

/**
 * Foundation Slack Client.
 * Handles dispatching formatted meeting summaries to a connected channel.
 * Uses mock mode if credentials/webhook configuration is missing.
 */
export async function sendSlackUpdate(
  messageText: string,
  configuration: any
): Promise<SlackPostResult> {
  const channel = configuration?.channel || "#general";
  const webhookUrl = configuration?.webhookUrl;

  console.log(`[Slack Client] Dispatching update to channel ${channel}...`);

  if (!webhookUrl) {
    console.log(`[Slack Client] [MOCK MODE] Webhook URL not configured. Message text would be:`);
    console.log("-----------------------------------------");
    console.log(messageText);
    console.log("-----------------------------------------");
    return {
      success: true,
      channel,
      isMock: true,
    };
  }

  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: messageText,
        channel: channel,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Slack API returned status ${res.status}: ${errText}`);
    }

    console.log(`[Slack Client] Successfully posted update to Slack channel: ${channel}`);
    return {
      success: true,
      channel,
      isMock: false,
    };
  } catch (err: any) {
    console.error(`[Slack Client] Failed to send message to ${channel}:`, err);
    return {
      success: false,
      channel,
      isMock: false,
      error: err.message || "Failed to dispatch Slack API call",
    };
  }
}
