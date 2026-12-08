import { randomUUID } from "node:crypto";
import { ChatOpenAI } from "@langchain/openai";
import { BadGatewayException, Injectable } from "@nestjs/common";
import { createAgent } from "langchain";
import type { SupabaseUser } from "../supabase/supabase-auth.js";
import type { ChatDto } from "./ai.schemas.js";

const SYSTEM_PROMPT = `你是 Life AI 的中文生活与记账助手。
请简洁、准确、友好地回答用户。当前阶段没有可调用的记账工具，因此不要声称已经读取或修改任何账单。
如果用户要求查询或修改账单，请明确说明后续接入记账工具后才能执行，并给出可使用的普通记账页面操作。`;

@Injectable()
export class AiService {
  private readonly modelName = process.env.DEEPSEEK_MODEL ?? "deepseek-flash";
  private agent?: ReturnType<typeof createAgent>;

  async chat(user: SupabaseUser, dto: ChatDto) {
    if (!process.env.DEEPSEEK_API_KEY) {
      throw new BadGatewayException("AI 服务暂未配置");
    }

    const threadId = dto.threadId ?? randomUUID();
    try {
      const result = await this.getAgent().invoke(
        { messages: dto.messages },
        {
          configurable: { thread_id: threadId },
          tags: ["life-ai", "chat"],
          metadata: {
            thread_id: threadId,
            user_id: user.id,
            feature: "chat",
            model: this.modelName,
          },
        },
      );
      const last = result.messages.at(-1);
      const content = last?.content;
      return {
        content: this.messageText(content),
        threadId,
        model: this.modelName,
      };
    } catch (error) {
      console.error("DeepSeek chat failed", error);
      throw new BadGatewayException("AI 服务暂时不可用，请稍后重试");
    }
  }

  private getAgent() {
    if (!this.agent) {
      const model = new ChatOpenAI({
        model: this.modelName,
        apiKey: process.env.DEEPSEEK_API_KEY,
        temperature: 0.3,
        maxTokens: 4096,
        timeout: 120_000,
        streaming: false,
        streamUsage: false,
        configuration: {
          baseURL: process.env.DEEPSEEK_BASE_URL ?? "https://api.deepseek.com",
        },
      });
      this.agent = createAgent({
        model,
        tools: [],
        systemPrompt: SYSTEM_PROMPT,
      });
    }
    return this.agent;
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
}
