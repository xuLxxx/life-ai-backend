import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class ConversationResponseDto {
  @ApiProperty({ format: "uuid" })
  id: string;

  @ApiProperty({ example: "记录本月开支" })
  title: string;

  @ApiProperty({ example: 12 })
  messageCount: number;

  @ApiPropertyOptional({ nullable: true, format: "date-time" })
  lastMessageAt?: string | null;

  @ApiProperty({ format: "date-time" })
  createdAt: string;

  @ApiProperty({ format: "date-time" })
  updatedAt: string;
}

export class MessageResponseDto {
  @ApiProperty({ format: "uuid" })
  id: string;

  @ApiProperty({ format: "uuid" })
  conversationId: string;

  @ApiProperty({ enum: ["user", "assistant"] })
  role: "user" | "assistant";

  @ApiProperty({ example: "帮我分析一下今天的开支" })
  content: string;

  @ApiProperty({ example: 18 })
  tokenCount: number;

  @ApiProperty({ format: "date-time" })
  createdAt: string;

  @ApiProperty({ format: "date-time" })
  updatedAt: string;
}

export class ConversationListResponseDto {
  @ApiProperty({ type: [ConversationResponseDto] })
  items: ConversationResponseDto[];

  @ApiPropertyOptional({ nullable: true })
  nextCursor?: string | null;

  @ApiProperty({ example: false })
  hasMore: boolean;
}

export class MessageListResponseDto {
  @ApiProperty({ type: [MessageResponseDto] })
  items: MessageResponseDto[];

  @ApiPropertyOptional({ nullable: true })
  nextCursor?: string | null;

  @ApiProperty({ example: false })
  hasMore: boolean;
}

export class WarningResponseDto {
  @ApiProperty({ example: 30 })
  messageCount: number;

  @ApiProperty({ example: 12000 })
  tokenCount: number;

  @ApiProperty({ example: 800000 })
  tokenLimit: number;

  @ApiProperty({ example: true })
  messageCountExceeded: boolean;

  @ApiProperty({ example: false })
  tokenLimitApproaching: boolean;

  @ApiPropertyOptional({ nullable: true })
  message?: string | null;
}

export class ChatResponseDto {
  @ApiProperty({ format: "uuid" })
  conversationId: string;

  @ApiProperty({ type: MessageResponseDto })
  userMessage: MessageResponseDto;

  @ApiProperty({ type: MessageResponseDto })
  assistantMessage: MessageResponseDto;

  @ApiProperty({ type: WarningResponseDto })
  warning: WarningResponseDto;
}
