import { AccessToken } from "livekit-server-sdk";

export interface TokenOptions {
  roomName: string;
  participantName: string;
  identity: string;
  isHost?: boolean;
}

/**
 * Generates an Access Token for a participant to join a LiveKit meeting room.
 * This function runs server-side (Next.js server action or API route).
 */
export async function generateLiveKitToken(options: TokenOptions): Promise<string> {
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;

  if (!apiKey || !apiSecret) {
    console.warn("[LiveKit Token Service] Warning: Missing LIVEKIT_API_KEY or LIVEKIT_API_SECRET. Falling back to mock token.");
    return "mock_livekit_token_" + Math.random().toString(36).substring(7);
  }

  // Create standard LiveKit Access Token
  const token = new AccessToken(apiKey, apiSecret, {
    identity: options.identity,
    name: options.participantName,
  });

  // Grant room capabilities
  token.addGrant({
    roomJoin: true,
    room: options.roomName,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
    roomAdmin: options.isHost || false,
  });

  // Set TTL of token (e.g. 4 hours)
  token.ttl = 4 * 60 * 60;

  return token.toJwt();
}
