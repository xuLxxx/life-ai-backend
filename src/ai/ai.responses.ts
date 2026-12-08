import { ApiProperty } from "@nestjs/swagger";

export class ChatResponseDto {
  @ApiProperty({ example: "已经帮你整理好可用的回复。" })
  content: string;

  @ApiProperty({ format: "uuid" })
  threadId: string;

  @ApiProperty({ example: "deepseek-flash" })
  model: string;
}
