
import type { Db, ObjectId } from 'mongodb';

export type ConversationStatus = 'open' | 'closed';

export type MessageDirection = 'inbound' | 'outbound' | 'note';

export type MessageStatus =
  | 'queued'
  | 'sent'
  | 'delivered'
  | 'failed';

export type OutboxStatus =
  | 'pending'
  | 'processing'
  | 'sent'
  | 'delivered'
  | 'failed';

export interface WorkspaceDoc {
  _id: string;
  name: string;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ConversationDoc {
  _id?: ObjectId;
  workspaceId: string;
  contact: string;
  assignee: string | null;
  status: ConversationStatus;
  lastMessageAt: Date | null;
  lastActivityAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface MessageDoc {
  _id?: ObjectId;
  workspaceId: string;
  contact: string;
  conversationId: ObjectId;
  direction: MessageDirection;

  // Pigeon message ID for inbound messages or accepted outbound messages.
  providerMessageId?: string;

  // Client-generated idempotency reference for outbound replies.
  clientRef?: string;

  text: string;
  status?: MessageStatus;
  occurredAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface WebhookEventDoc {
  _id?: ObjectId;
  workspaceId: string;
  eventId: string;
  type: string;
  occurredAt: Date;
  receivedAt: Date;
  processedAt?: Date;
}

export interface OutboxDoc {
  _id?: ObjectId;
  workspaceId: string;
  contact: string;
  conversationId: ObjectId;
  messageId: ObjectId;
  clientRef: string;
  text: string;

  status: OutboxStatus;
  attempts: number;
  nextAttemptAt: Date;

  // Worker lease: another process may take over after this expires.
  lockedBy?: string;
  lockedUntil?: Date;

  providerMessageId?: string;
  lastError?: string;

  createdAt: Date;
  updatedAt: Date;
}

export interface WorkspaceEventDoc {
  _id?: ObjectId;
  workspaceId: string;
  seq: number;
  type: string;
  contact?: string;
  payload: Record<string, unknown>;
  createdAt: Date;
}

export interface WorkspaceCounterDoc {
  _id: string;
  seq: number;
}

export interface SessionDoc {
  _id: string;
  userId: string;
  workspaces: Array<{
    id: string;
    role: 'admin' | 'agent';
  }>;
  expiresAt: Date;
  createdAt: Date;
}

export function getCollections(db: Db) {
  return {
    workspaces: db.collection<WorkspaceDoc>('workspaces'),
    conversations: db.collection<ConversationDoc>('conversations'),
    messages: db.collection<MessageDoc>('messages'),
    webhookEvents: db.collection<WebhookEventDoc>('webhook_events'),
    outbox: db.collection<OutboxDoc>('outbox'),
    workspaceEvents: db.collection<WorkspaceEventDoc>('workspace_events'),
    workspaceCounters: db.collection<WorkspaceCounterDoc>('workspace_counters'),
    sessions: db.collection<SessionDoc>('sessions'),
  };
}
