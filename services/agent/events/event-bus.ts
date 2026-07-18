import { PlatformEventType, PlatformEventPayload } from "./event-types";

export type EventCallback = (event: PlatformEventPayload) => Promise<void> | void;

export class EventBus {
  private static instance: EventBus;
  private subscribers: Map<PlatformEventType, Set<EventCallback>> = new Map();

  private constructor() {}

  public static getInstance(): EventBus {
    if (!EventBus.instance) {
      EventBus.instance = new EventBus();
    }
    return EventBus.instance;
  }

  /**
   * Subscribe to a platform event.
   */
  public subscribe(type: PlatformEventType, callback: EventCallback): void {
    if (!this.subscribers.has(type)) {
      this.subscribers.set(type, new Set());
    }
    this.subscribers.get(type)!.add(callback);
    console.log(`[EventBus] Subscribed callback to event: ${type}`);
  }

  /**
   * Unsubscribe from a platform event.
   */
  public unsubscribe(type: PlatformEventType, callback: EventCallback): void {
    if (this.subscribers.has(type)) {
      this.subscribers.get(type)!.delete(callback);
      console.log(`[EventBus] Unsubscribed callback from event: ${type}`);
    }
  }

  /**
   * Publish an event to all subscribers.
   */
  public async publish(event: PlatformEventPayload): Promise<void> {
    console.log(`[EventBus] Publishing event: ${event.eventType} (ID: ${event.eventId})`);
    const callbacks = this.subscribers.get(event.eventType);
    
    if (callbacks && callbacks.size > 0) {
      const promises: Promise<void>[] = [];
      for (const callback of callbacks) {
        try {
          const res = callback(event);
          if (res instanceof Promise) {
            promises.push(res);
          }
        } catch (err) {
          console.error(`[EventBus] Error in callback for event ${event.eventType}:`, err);
        }
      }
      if (promises.length > 0) {
        await Promise.allSettled(promises);
      }
    }
  }
}
export default EventBus;
