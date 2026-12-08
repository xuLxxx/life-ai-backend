export interface ConversationRow {
  id: string;
  user_id: string;
  title: string;
  message_count: number;
  token_count: number;
  last_message_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface MessageRow {
  id: string;
  conversation_id: string;
  user_id: string;
  role: "user" | "assistant";
  content: string;
  token_count: number;
  created_at: string;
  updated_at: string;
}

export interface WarningState {
  messageCount: number;
  tokenCount: number;
  tokenLimit: number;
  messageCountExceeded: boolean;
  tokenLimitApproaching: boolean;
  message: string | null;
}

export interface OperationEvent {
  id: string;
  conversationId: string;
  tool: string;
  operationType: string;
  title: string;
  description: string;
  payload: Record<string, unknown>;
  status: "pending";
  allowedDecisions: Array<"approve" | "reject">;
}
