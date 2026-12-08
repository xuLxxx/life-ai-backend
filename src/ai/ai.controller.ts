import { CurrentUser } from "@nestjs/authentication";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { Response } from "express";
import { ApiCreatedEnvelope, ApiOkEnvelope } from "../common/swagger.js";
import { AccessToken } from "../profile/access-token.decorator.js";
import type { SupabaseUser } from "../supabase/supabase-auth.js";
import {
  ChatResponseDto,
  ConversationListResponseDto,
  ConversationResponseDto,
  MessageListResponseDto,
} from "./ai.responses.js";
import {
  type ChatDto,
  type CreateConversationDto,
  chatSchema,
  createConversationSchema,
  type ListConversationsDto,
  type ListMessagesDto,
  listConversationsSchema,
  listMessagesSchema,
  type ResumeOperationDto,
  resumeOperationSchema,
  type UpdateConversationDto,
  updateConversationSchema,
} from "./ai.schemas.js";
import { AiService } from "./ai.service.js";

@ApiTags("ai")
@ApiBearerAuth()
@Controller("ai")
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Post("conversations")
  @ApiOperation({ summary: "创建 AI 会话" })
  @ApiCreatedEnvelope(ConversationResponseDto)
  createConversation(
    @CurrentUser() user: SupabaseUser,
    @AccessToken() token: string,
    @Body({ schema: createConversationSchema }) dto: CreateConversationDto,
  ) {
    return this.ai.createConversation(user, token, dto);
  }

  @Get("conversations")
  @ApiOperation({ summary: "游标分页查询 AI 会话列表" })
  @ApiOkEnvelope(ConversationListResponseDto)
  listConversations(
    @CurrentUser() user: SupabaseUser,
    @AccessToken() token: string,
    @Query({ schema: listConversationsSchema }) query: ListConversationsDto,
  ) {
    return this.ai.listConversations(user, token, query);
  }

  @Patch("conversations/:id")
  @ApiOperation({ summary: "修改 AI 会话标题" })
  @ApiOkEnvelope(ConversationResponseDto)
  updateConversation(
    @CurrentUser() user: SupabaseUser,
    @AccessToken() token: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body({ schema: updateConversationSchema }) dto: UpdateConversationDto,
  ) {
    return this.ai.updateConversation(user, token, id, dto);
  }

  @Delete("conversations/:id")
  @ApiOperation({ summary: "删除 AI 会话及其消息" })
  @ApiOkEnvelope({ type: "null", nullable: true })
  deleteConversation(
    @CurrentUser() user: SupabaseUser,
    @AccessToken() token: string,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.ai.deleteConversation(user, token, id);
  }

  @Get("conversations/:id/messages")
  @ApiOperation({ summary: "查询或增量同步 AI 消息" })
  @ApiOkEnvelope(MessageListResponseDto)
  listMessages(
    @CurrentUser() user: SupabaseUser,
    @AccessToken() token: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Query({ schema: listMessagesSchema }) query: ListMessagesDto,
  ) {
    return this.ai.listMessages(user, token, id, query);
  }

  @Post("chat")
  @HttpCode(200)
  @ApiOperation({ summary: "非流式 AI 聊天" })
  @ApiOkEnvelope(ChatResponseDto)
  chat(
    @CurrentUser() user: SupabaseUser,
    @AccessToken() token: string,
    @Body({ schema: chatSchema }) dto: ChatDto,
  ) {
    return this.ai.chat(user, token, dto);
  }

  @Post("chat/stream")
  @ApiOperation({ summary: "SSE 流式 AI 聊天" })
  async streamChat(
    @CurrentUser() user: SupabaseUser,
    @AccessToken() token: string,
    @Body({ schema: chatSchema }) dto: ChatDto,
    @Res() response: Response,
  ) {
    return this.writeSse(response, this.ai.streamChat(user, token, dto));
  }

  @Post("operations/resume")
  @ApiOperation({ summary: "确认或取消 LangGraph 中断操作并继续执行" })
  async resumeOperation(
    @CurrentUser() user: SupabaseUser,
    @AccessToken() token: string,
    @Body({ schema: resumeOperationSchema }) dto: ResumeOperationDto,
    @Res() response: Response,
  ) {
    return this.writeSse(response, this.ai.resumeOperation(user, token, dto));
  }

  private async writeSse(
    response: Response,
    events: AsyncIterable<{ type: string }>,
  ) {
    response.status(200);
    response.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    response.setHeader("Cache-Control", "no-cache, no-transform");
    response.setHeader("Connection", "keep-alive");
    response.setHeader("X-Accel-Buffering", "no");
    response.flushHeaders();

    let closed = false;
    response.on("close", () => {
      closed = true;
    });

    try {
      for await (const event of events) {
        if (closed) break;
        response.write(`event: ${event.type}\n`);
        response.write(`data: ${JSON.stringify(event)}\n\n`);
      }
      if (!closed) response.write("event: done\ndata: [DONE]\n\n");
    } catch (error) {
      if (!closed) {
        const message =
          error instanceof Error ? error.message : "AI 服务暂时不可用";
        response.write(
          `event: error\ndata: ${JSON.stringify({ message })}\n\n`,
        );
      }
    } finally {
      response.end();
    }
  }
}
