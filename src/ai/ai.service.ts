import type { BaseMessage } from "@langchain/core/messages";
import { AIMessage, HumanMessage } from "@langchain/core/messages";
import { Command, isInterrupted } from "@langchain/langgraph";
import { PostgresSaver } from "@langchain/langgraph-checkpoint-postgres";
import { ChatOpenAI } from "@langchain/openai";
import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  createAgent,
  humanInTheLoopMiddleware,
  summarizationMiddleware,
} from "langchain";
import { SupabaseService } from "../supabase/supabase.service.js";
import type { SupabaseUser } from "../supabase/supabase-auth.js";
import { TransactionsService } from "../transactions/transactions.service.js";
import type {
  ChatDto,
  CreateConversationDto,
  ListConversationsDto,
  ListMessagesDto,
  ResumeOperationDto,
  UpdateConversationDto,
} from "./ai.schemas.js";
import type {
  ConversationRow,
  MessageRow,
  OperationEvent,
  WarningState,
} from "./ai.types.js";
import {
  aiToolContextSchema,
  createTransactionTools,
} from "./transaction.tools.js";

const SYSTEM_PROMPT = `你是 Life AI 的中文生活与记账助手。
请简洁、准确、友好地回答用户。你可以调用工具查询、统计、创建、修改和删除当前用户的记账记录。
查询金额总计时优先使用统计工具，不要自行臆造账单数据。回答“本月开支”等问题时，将 expense 解释为支出、income 解释为收入。
用户要求记账时，从自然语言中提取金额、收支类型、分类、日期和备注；信息不足时先追问，日期未说明可使用工具默认的今天。
创建、修改或删除操作需要用户确认；只有用户批准后工具才会执行。工具结果优先于你的推测。`;
const SUMMARY_PROMPT = `你是对话上下文压缩助手。请阅读以下历史消息，生成中文摘要，供后续对话继续使用。
必须保留：用户目标、明确约束、关键事实、已确认决定、金额/日期/分类等结构化信息、尚未完成的事项。
如果多条消息之间存在冲突，以较晚且明确的信息为准；不要臆造内容，不要提及“摘要过程”。只输出摘要内容。

历史消息：
{messages}`;
const MESSAGE_WARNING_THRESHOLD = 30;
const TOKEN_WARNING_RATIO = 0.8;
const DEFAULT_TOKEN_LIMIT = 1_000_000;
const DEFAULT_CONTEXT_WINDOW_MESSAGES = 20;
const DEFAULT_SUMMARY_TRIGGER_MESSAGES = 40;
const SUMMARY_TOKEN_RATIO = 0.7;

type CursorPayload = { timestamp: string; id: string };

@Injectable()
export class AiService {
  private readonly modelName = process.env.DEEPSEEK_MODEL ?? "deepseek-flash";
  private readonly tokenLimit = this.positiveNumber(
    process.env.DEEPSEEK_CONTEXT_TOKENS,
    DEFAULT_TOKEN_LIMIT,
  );
  private readonly messageWarningThreshold = this.positiveNumber(
    process.env.AI_MESSAGE_WARNING_THRESHOLD,
    MESSAGE_WARNING_THRESHOLD,
  );
  private readonly contextWindowMessages = this.positiveInteger(
    process.env.AI_CONTEXT_WINDOW_MESSAGES,
    DEFAULT_CONTEXT_WINDOW_MESSAGES,
  );
  private readonly summaryTriggerMessages = Math.max(
    this.positiveInteger(
      process.env.AI_CONTEXT_SUMMARY_TRIGGER_MESSAGES,
      DEFAULT_SUMMARY_TRIGGER_MESSAGES,
    ),
    this.contextWindowMessages + 1,
  );
  private model?: ChatOpenAI;
  private agent?: ReturnType<typeof createAgent>;
  private checkpointer?: PostgresSaver;
  private checkpointerSetup?: Promise<void>;

  constructor(
    private readonly supabase: SupabaseService,
    private readonly transactions: TransactionsService,
  ) {}

  async createConversation(
    user: SupabaseUser,
    token: string,
    dto: CreateConversationDto,
  ) {
    const { data, error } = await this.supabase
      .forUser(token)
      .from("ai_conversations")
      .insert({
        user_id: user.id,
        title: dto.title ?? "新会话",
      })
      .select("*")
      .single();
    if (error) throw new BadRequestException(error.message);
    return this.mapConversation(data as ConversationRow);
  }

  async listConversations(
    user: SupabaseUser,
    token: string,
    query: ListConversationsDto,
  ) {
    let request = this.supabase
      .forUser(token)
      .from("ai_conversations")
      .select("*")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(query.limit + 1);

    if (query.cursor) {
      const cursor = this.decodeCursor(query.cursor);
      request = request.or(
        `updated_at.lt.${cursor.timestamp},and(updated_at.eq.${cursor.timestamp},id.lt.${cursor.id})`,
      );
    }

    const { data, error } = await request;
    if (error) throw new BadRequestException(error.message);
    const rows = (data ?? []) as ConversationRow[];
    const items = rows.slice(0, query.limit);
    return {
      items: items.map((row) => this.mapConversation(row)),
      nextCursor: this.pageCursor(items),
      hasMore: rows.length > query.limit,
    };
  }

  async updateConversation(
    user: SupabaseUser,
    token: string,
    id: string,
    dto: UpdateConversationDto,
  ) {
    const { data, error } = await this.supabase
      .forUser(token)
      .from("ai_conversations")
      .update({ title: dto.title, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", user.id)
      .select("*")
      .maybeSingle();
    if (error) throw new BadRequestException(error.message);
    if (!data) throw new NotFoundException("会话不存在");
    return this.mapConversation(data as ConversationRow);
  }

  async deleteConversation(user: SupabaseUser, token: string, id: string) {
    const { data, error } = await this.supabase
      .forUser(token)
      .from("ai_conversations")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id)
      .select("id")
      .maybeSingle();
    if (error) throw new BadRequestException(error.message);
    if (!data) throw new NotFoundException("会话不存在");
    return { message: "会话已删除" };
  }

  async listMessages(
    user: SupabaseUser,
    token: string,
    conversationId: string,
    query: ListMessagesDto,
  ) {
    await this.requireConversation(user, token, conversationId);
    const syncing = Boolean(query.updatedSince);
    const timestampColumn = syncing ? "updated_at" : "created_at";
    let request = this.supabase
      .forUser(token)
      .from("ai_messages")
      .select("*")
      .eq("conversation_id", conversationId)
      .eq("user_id", user.id)
      .order(timestampColumn, { ascending: syncing })
      .order("id", { ascending: syncing })
      .limit(query.limit + 1);

    if (query.updatedSince) {
      request = request.gte("updated_at", query.updatedSince);
    }
    if (query.cursor) {
      const cursor = this.decodeCursor(query.cursor);
      request = syncing
        ? request.or(
            `${timestampColumn}.gt.${cursor.timestamp},and(${timestampColumn}.eq.${cursor.timestamp},id.gt.${cursor.id})`,
          )
        : request.or(
            `${timestampColumn}.lt.${cursor.timestamp},and(${timestampColumn}.eq.${cursor.timestamp},id.lt.${cursor.id})`,
          );
    }

    const { data, error } = await request;
    if (error) throw new BadRequestException(error.message);
    const rows = (data ?? []) as MessageRow[];
    const items = rows.slice(0, query.limit);
    return {
      items: items.map((row) => this.mapMessage(row)),
      nextCursor: this.pageCursor(items, timestampColumn),
      hasMore: rows.length > query.limit,
    };
  }

  async chat(user: SupabaseUser, token: string, dto: ChatDto) {
    let userMessage: ReturnType<AiService["mapMessage"]> | undefined;
    let assistantMessage: ReturnType<AiService["mapMessage"]> | undefined;
    let warning: WarningState | undefined;
    let operation: OperationEvent | undefined;
    for await (const event of this.streamChat(user, token, dto)) {
      if (event.type === "user") userMessage = event.data;
      if (event.type === "message") assistantMessage = event.data;
      if (event.type === "warning") warning = event.data;
      if (event.type === "operation") operation = event.data;
    }
    if (operation) {
      return {
        conversationId: dto.conversationId,
        userMessage,
        assistantMessage: null,
        warning,
        operation,
      };
    }
    if (!userMessage || !assistantMessage || !warning) {
      throw new BadGatewayException("AI 回复未完成");
    }
    return {
      conversationId: dto.conversationId,
      userMessage,
      assistantMessage,
      warning,
      operation: null,
    };
  }

  async *streamChat(user: SupabaseUser, token: string, dto: ChatDto) {
    this.requireApiKey();
    const conversation = await this.requireConversation(
      user,
      token,
      dto.conversationId,
    );
    const inputTokens = await this.countTokens([new HumanMessage(dto.content)]);
    const warning = this.warningState(conversation, inputTokens);
    yield { type: "warning" as const, data: warning };

    const userMessage = await this.saveMessage(user, token, {
      conversationId: dto.conversationId,
      role: "user",
      content: dto.content,
      tokenCount: inputTokens,
    });
    yield { type: "user" as const, data: this.mapMessage(userMessage) };

    const titlePromise =
      conversation.title === "新会话" || conversation.message_count === 0
        ? this.generateTitle(dto.content)
        : Promise.resolve<string | null>(null);
    const messages = [new HumanMessage(dto.content)];

    let content = "";
    try {
      const agent = await this.getAgent();
      const run = await agent.stream(
        { messages },
        {
          streamMode: ["messages", "values"],
          configurable: {
            thread_id: dto.conversationId,
            user_id: user.id,
            feature: "chat",
            model: this.modelName,
          },
          context: { user, token },
        },
      );
      let interrupts: Array<{ interruptId: string; payload: unknown }> = [];
      for await (const chunk of run) {
        if (!Array.isArray(chunk) || chunk.length < 2) continue;
        const [mode, data] = chunk;
        if (mode === "messages") {
          const [message] = data;
          if (message.type !== "ai") continue;
          const text = this.messageText(message.content);
          if (text) {
            content += text;
            yield { type: "delta" as const, data: text };
          }
        }
        if (mode === "values") {
          interrupts = this.extractInterrupts(data);
        }
      }
      if (interrupts.length > 0) {
        for (const interrupt of interrupts) {
          if (interrupt.payload && this.isOperationPayload(interrupt.payload)) {
            yield {
              type: "operation" as const,
              data: this.mapOperation(
                interrupt.interruptId,
                dto.conversationId,
                interrupt.payload,
              ),
            };
          }
        }
        return;
      }
    } catch (error) {
      console.error("DeepSeek chat failed", error);
      throw new BadGatewayException("AI 服务暂时不可用，请稍后重试");
    }

    if (!content) throw new BadGatewayException("AI 未返回有效内容");
    const assistantTokenCount = await this.countTokens([
      new AIMessage(content),
    ]);
    const assistantMessage = await this.saveMessage(user, token, {
      conversationId: dto.conversationId,
      role: "assistant",
      content,
      tokenCount: assistantTokenCount,
    });
    const title = await titlePromise;
    if (title)
      await this.saveGeneratedTitle(user, token, dto.conversationId, title);
    yield {
      type: "message" as const,
      data: this.mapMessage(assistantMessage),
      title,
    };
  }

  async *resumeOperation(
    user: SupabaseUser,
    token: string,
    dto: ResumeOperationDto,
  ) {
    this.requireApiKey();
    await this.requireConversation(user, token, dto.conversationId);
    const agent = await this.getAgent();
    const decision = dto.approve
      ? { type: "approve" as const }
      : {
          type: "reject" as const,
          message: dto.message ?? "用户取消了该操作，不要重试相同操作。",
        };

    const run = await agent.stream(
      new Command({ resume: { [dto.interruptId]: decision } }),
      {
        streamMode: ["messages", "values"],
        configurable: {
          thread_id: dto.conversationId,
          user_id: user.id,
          feature: "chat-operation-resume",
        },
        context: { user, token },
      },
    );

    let content = "";
    let interrupts: Array<{ interruptId: string; payload: unknown }> = [];
    yield {
      type: "operation_result" as const,
      data: {
        id: dto.interruptId,
        conversationId: dto.conversationId,
        status: dto.approve ? "approved" : "cancelled",
      },
    };
    for await (const chunk of run) {
      if (!Array.isArray(chunk) || chunk.length < 2) continue;
      const [mode, data] = chunk;
      if (mode === "messages") {
        const [message] = data;
        if (message.type !== "ai") continue;
        const text = this.messageText(message.content);
        if (text) {
          content += text;
          yield { type: "delta" as const, data: text };
        }
      }
      if (mode === "values") {
        interrupts = this.extractInterrupts(data);
      }
    }
    if (interrupts.length > 0) {
      for (const interrupt of interrupts) {
        if (interrupt.payload && this.isOperationPayload(interrupt.payload)) {
          yield {
            type: "operation" as const,
            data: this.mapOperation(
              interrupt.interruptId,
              dto.conversationId,
              interrupt.payload,
            ),
          };
        }
      }
      return;
    }

    if (content) {
      const saved = await this.saveMessage(user, token, {
        conversationId: dto.conversationId,
        role: "assistant",
        content,
        tokenCount: await this.countTokens([new AIMessage(content)]),
      });
      yield {
        type: "message" as const,
        data: this.mapMessage(saved),
        title: null,
      };
    }
  }

  private async getAgent() {
    if (!this.agent) {
      const checkpointer = await this.getCheckpointer();
      this.agent = createAgent({
        model: this.getModel(true),
        tools: createTransactionTools(this.transactions),
        systemPrompt: SYSTEM_PROMPT,
        checkpointer,
        contextSchema: aiToolContextSchema,
        middleware: [
          summarizationMiddleware({
            model: this.getModel(false),
            trigger: [
              { messages: this.summaryTriggerMessages },
              {
                tokens: Math.max(
                  1,
                  Math.floor(this.tokenLimit * SUMMARY_TOKEN_RATIO),
                ),
              },
            ],
            keep: { messages: this.contextWindowMessages },
            tokenCounter: (messages) => this.countTokens(messages),
            summaryPrompt: SUMMARY_PROMPT,
            summaryPrefix: "以下是此前对话的关键摘要：",
          }),
          humanInTheLoopMiddleware({
            interruptOn: {
              create_transaction: {
                allowedDecisions: ["approve", "reject"],
                description:
                  "请确认是否创建这条记账记录，确认后才会写入数据库。",
              },
              update_transaction: {
                allowedDecisions: ["approve", "reject"],
                description:
                  "请确认是否修改这条记账记录，确认后才会写入数据库。",
              },
              delete_transaction: {
                allowedDecisions: ["approve", "reject"],
                description:
                  "删除操作不可恢复，请确认是否继续删除这条记账记录。",
              },
            },
            interruptMode: "per_call",
            descriptionPrefix: "此操作会修改数据，需要用户确认",
          }),
        ],
      });
    }
    return this.agent;
  }

  private async getCheckpointer() {
    if (!this.checkpointer) {
      const connectionString = process.env.DATABASE_URL;
      if (!connectionString) {
        throw new BadGatewayException("AI 会话检查点未配置 DATABASE_URL");
      }
      this.checkpointer = PostgresSaver.fromConnString(connectionString, {
        schema: "langgraph",
      });
      this.checkpointerSetup = this.checkpointer.setup();
    }
    await this.checkpointerSetup;
    return this.checkpointer;
  }

  private getModel(streaming: boolean) {
    if (streaming && this.model) return this.model;
    const model = new ChatOpenAI({
      model: this.modelName,
      apiKey: process.env.DEEPSEEK_API_KEY,
      temperature: 0.3,
      maxTokens: 4096,
      timeout: 120_000,
      streaming,
      streamUsage: false,
      configuration: {
        baseURL: process.env.DEEPSEEK_BASE_URL ?? "https://api.deepseek.com",
      },
    });
    if (streaming) this.model = model;
    return model;
  }

  private async generateTitle(input: string) {
    try {
      const result = await this.getModel(false).invoke(
        [
          {
            role: "system",
            content:
              "下面是用户第一条消息，生成简短会话标题，5到15个字，只输出标题，不要标点和解释，根据用户的信息生成，不要生成笼统的新对话，对话等标题，也不要偏离用户的信息。",
          },
          { role: "user", content: input.slice(0, 2_000) },
        ],
        {
          tags: ["life-ai", "title"],
          metadata: { feature: "conversation-title", model: this.modelName },
        },
      );
      const title = this.messageText(result.content)
        .replace(/[\r\n]+/g, " ")
        .trim()
        .slice(0, 80);
      return title || input.slice(0, 15);
    } catch (error) {
      console.error("Generate AI conversation title failed", error);
      return input.slice(0, 15);
    }
  }

  private async saveMessage(
    user: SupabaseUser,
    token: string,
    message: {
      conversationId: string;
      role: "user" | "assistant";
      content: string;
      tokenCount: number;
    },
  ) {
    const { data, error } = await this.supabase
      .forUser(token)
      .from("ai_messages")
      .insert({
        conversation_id: message.conversationId,
        user_id: user.id,
        role: message.role,
        content: message.content,
        token_count: message.tokenCount,
      })
      .select("*")
      .single();
    if (error) throw new BadRequestException(error.message);
    return data as MessageRow;
  }

  private async saveGeneratedTitle(
    user: SupabaseUser,
    token: string,
    conversationId: string,
    title: string,
  ) {
    const { error } = await this.supabase
      .forUser(token)
      .from("ai_conversations")
      .update({ title, updated_at: new Date().toISOString() })
      .eq("id", conversationId)
      .eq("user_id", user.id)
      .eq("title", "新会话");
    if (error) throw new BadRequestException(error.message);
  }

  private async requireConversation(
    user: SupabaseUser,
    token: string,
    id: string,
  ) {
    const { data, error } = await this.supabase
      .forUser(token)
      .from("ai_conversations")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) throw new BadRequestException(error.message);
    if (!data) throw new NotFoundException("会话不存在");
    return data as ConversationRow;
  }

  private async countTokens(messages: BaseMessage[]) {
    try {
      const result =
        await this.getModel(false).getNumTokensFromMessages(messages);
      return result.totalCount;
    } catch {
      return messages.reduce(
        (total, message) =>
          total + Math.ceil(this.messageText(message.content).length / 2),
        0,
      );
    }
  }

  private warningState(conversation: ConversationRow, pendingTokens: number) {
    const messageCount = conversation.message_count + 1;
    const tokenCount = conversation.token_count + pendingTokens;
    const messageCountExceeded = messageCount >= this.messageWarningThreshold;
    const tokenLimitApproaching =
      tokenCount >= this.tokenLimit * TOKEN_WARNING_RATIO;
    const messages = [
      messageCountExceeded
        ? `对话已有 ${messageCount} 条消息，建议新建会话，降低成本并避免上下文溢出。`
        : null,
      tokenLimitApproaching
        ? `当前上下文已接近模型上限的 80%，建议新建会话。`
        : null,
    ].filter(Boolean);
    return {
      messageCount,
      tokenCount,
      tokenLimit: this.tokenLimit,
      messageCountExceeded,
      tokenLimitApproaching,
      message: messages.length > 0 ? messages.join(" ") : null,
    };
  }

  private mapConversation(row: ConversationRow) {
    return {
      id: row.id,
      title: row.title,
      messageCount: row.message_count,
      tokenCount: row.token_count,
      lastMessageAt: row.last_message_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private mapMessage(row: MessageRow) {
    return {
      id: row.id,
      conversationId: row.conversation_id,
      role: row.role,
      content: row.content,
      tokenCount: row.token_count,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private pageCursor(
    rows: Array<{ id: string; created_at?: string; updated_at: string }>,
    field: "created_at" | "updated_at" = "updated_at",
  ) {
    const last = rows.at(-1);
    if (!last) return null;
    const timestamp = last[field] ?? last.updated_at;
    return Buffer.from(JSON.stringify({ timestamp, id: last.id })).toString(
      "base64url",
    );
  }

  private decodeCursor(cursor: string): CursorPayload {
    try {
      const value = JSON.parse(
        Buffer.from(cursor, "base64url").toString("utf8"),
      );
      if (
        typeof value !== "object" ||
        value === null ||
        typeof value.timestamp !== "string" ||
        typeof value.id !== "string"
      ) {
        throw new Error("invalid cursor");
      }
      const parsedDate = new Date(value.timestamp);
      if (Number.isNaN(parsedDate.getTime()))
        throw new Error("invalid timestamp");
      return value as CursorPayload;
    } catch {
      throw new BadRequestException("分页游标无效");
    }
  }

  private requireApiKey() {
    if (!process.env.DEEPSEEK_API_KEY) {
      throw new BadGatewayException("AI 服务暂未配置");
    }
  }

  private messageText(content: unknown) {
    if (typeof content === "string") return content;
    if (!Array.isArray(content)) return "";
    return content
      .filter(
        (part): part is { type: "text"; text: string } =>
          typeof part === "object" &&
          part !== null &&
          "type" in part &&
          part.type === "text" &&
          "text" in part &&
          typeof part.text === "string",
      )
      .map((part) => part.text)
      .join("");
  }

  private positiveNumber(value: string | undefined, fallback: number) {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
  }

  private positiveInteger(value: string | undefined, fallback: number) {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
  }

  private extractInterrupts(
    state: unknown,
  ): Array<{ interruptId: string; payload: unknown }> {
    if (!isInterrupted(state)) return [];

    return state.__interrupt__.flatMap((interrupt) =>
      interrupt.id && this.isOperationPayload(interrupt.value)
        ? [{ interruptId: interrupt.id, payload: interrupt.value }]
        : [],
    );
  }

  private isOperationPayload(payload: unknown): payload is {
    type: "tool_approval";
    tool_call_id: string;
    name: string;
    args: Record<string, unknown>;
    description: string;
  } {
    return (
      typeof payload === "object" &&
      payload !== null &&
      "type" in payload &&
      payload.type === "tool_approval" &&
      "tool_call_id" in payload &&
      typeof payload.tool_call_id === "string" &&
      "name" in payload &&
      typeof payload.name === "string" &&
      "args" in payload &&
      typeof payload.args === "object" &&
      payload.args !== null &&
      !Array.isArray(payload.args) &&
      "description" in payload &&
      typeof payload.description === "string"
    );
  }

  private mapOperation(
    interruptId: string,
    conversationId: string,
    payload: {
      type: "tool_approval";
      tool_call_id: string;
      name: string;
      args: Record<string, unknown>;
      description: string;
    },
  ): OperationEvent {
    return {
      id: interruptId,
      conversationId,
      tool: payload.name,
      operationType: payload.name,
      title: "需要确认操作",
      description: payload.description,
      payload: payload.args,
      status: "pending",
      allowedDecisions: ["approve", "reject"],
    };
  }
}
