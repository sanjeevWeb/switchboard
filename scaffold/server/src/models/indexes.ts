
import type { Db } from 'mongodb';
import { config } from '../config.js';
import type { WorkspaceDoc } from './collections.js';

export async function ensureIndexes(db: Db): Promise<void> {
  const {
    conversations,
    messages,
    webhookEvents,
    outbox,
    workspaceEvents,
    sessions,
  } = {
    conversations: db.collection('conversations'),
    messages: db.collection('messages'),
    webhookEvents: db.collection('webhook_events'),
    outbox: db.collection('outbox'),
    workspaceEvents: db.collection('workspace_events'),
    sessions: db.collection('sessions'),
  };

  // Exactly one conversation per contact in each workspace.
  await conversations.createIndex(
    { workspaceId: 1, contact: 1 },
    { unique: true, name: 'uq_conversation_workspace_contact' },
  );

  // Efficient inbox listing: newest activity first.
  await conversations.createIndex(
    { workspaceId: 1, status: 1, lastActivityAt: -1 },
    { name: 'idx_conversation_inbox' },
  );

  // Inbound provider message IDs must never be stored twice.
  await messages.createIndex(
    { workspaceId: 1, providerMessageId: 1 },
    {
      unique: true,
      name: 'uq_message_provider_id',
      partialFilterExpression: {
        providerMessageId: { $type: 'string' },
      },
    },
  );

  // A client reference identifies one outbound reply per workspace.
  await messages.createIndex(
    { workspaceId: 1, clientRef: 1 },
    {
      unique: true,
      name: 'uq_message_client_ref',
      partialFilterExpression: {
        clientRef: { $type: 'string' },
      },
    },
  );

  // Conversation history, oldest message first.
  await messages.createIndex(
    { workspaceId: 1, contact: 1, occurredAt: 1, _id: 1 },
    { name: 'idx_message_conversation_history' },
  );

  // Webhook event deduplication.
  await webhookEvents.createIndex(
    { workspaceId: 1, eventId: 1 },
    { unique: true, name: 'uq_webhook_workspace_event' },
  );

  // Worker scans for jobs ready to be sent or whose lease has expired.
  await outbox.createIndex(
    { status: 1, nextAttemptAt: 1, lockedUntil: 1 },
    { name: 'idx_outbox_worker' },
  );

  // One durable outbox job per outbound client reference.
  await outbox.createIndex(
    { workspaceId: 1, clientRef: 1 },
    { unique: true, name: 'uq_outbox_workspace_client_ref' },
  );

  // Fast lookup of outbound status by client reference.
  await outbox.createIndex(
    { workspaceId: 1, contact: 1, createdAt: -1 },
    { name: 'idx_outbox_contact' },
  );

  // Unique, monotonically increasing event sequence within each workspace.
  await workspaceEvents.createIndex(
    { workspaceId: 1, seq: 1 },
    { unique: true, name: 'uq_workspace_event_seq' },
  );

  // Replay events after a cursor.
  await workspaceEvents.createIndex(
    { workspaceId: 1, seq: 1, createdAt: 1 },
    { name: 'idx_workspace_event_replay' },
  );

  // Automatically remove expired login sessions.
  await sessions.createIndex(
    { expiresAt: 1 },
    { expireAfterSeconds: 0, name: 'ttl_session_expiry' },
  );
}

export async function seedWorkspaces(db: Db): Promise<void> {
  const workspaces = db.collection<WorkspaceDoc>('workspaces');

  const workspaceNames: Record<string, string> = {
    ws_acme: 'Acme',
    ws_globex: 'Globex',
  };

  const now = new Date();

  await Promise.all(
    Object.keys(config.pigeon.apiKeys).map((workspaceId) =>
      workspaces.updateOne(
        { _id: workspaceId },
        {
          $setOnInsert: {
            name: workspaceNames[workspaceId] ?? workspaceId,
            active: true,
            createdAt: now,
            updatedAt: now,
          },
        },
        { upsert: true },
      ),
    ),
  );
}
