export type PlatformEventType =
  | "meeting.started"
  | "meeting.completed"
  | "participant.joined"
  | "participant.left"
  | "transcript.updated"
  | "screenshot.captured"
  | "task.completed"
  | "task.overdue"
  | "organization.created"
  | "memory.updated"
  | "user.request";

export interface PlatformEventPayload {
  eventId: string;
  eventType: PlatformEventType;
  organizationId: string;
  timestamp: string;
  userId?: string | null;
  meetingId?: string | null;
  taskId?: string | null;
  metadata?: Record<string, any>;
}
