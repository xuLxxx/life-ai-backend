import { CurrentUser } from "@nestjs/authentication";
import { Body, Controller, HttpCode, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { ApiOkEnvelope } from "../common/swagger.js";
import type { SupabaseUser } from "../supabase/supabase-auth.js";
import { ChatResponseDto } from "./ai.responses.js";
import { type ChatDto, chatSchema } from "./ai.schemas.js";
import { AiService } from "./ai.service.js";

@ApiTags("ai")
@ApiBearerAuth()
@Controller("ai")
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Post("chat")
  @HttpCode(200)
  @ApiOperation({ summary: "与 DeepSeek 进行聊天（暂未接入记账工具）" })
  @ApiOkEnvelope(ChatResponseDto)
  chat(
    @CurrentUser() user: SupabaseUser,
    @Body({ schema: chatSchema }) dto: ChatDto,
  ) {
    return this.ai.chat(user, dto);
  }
}
