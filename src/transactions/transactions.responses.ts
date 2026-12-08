import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class TransactionResponseDto {
  @ApiProperty({ format: "uuid" })
  id: string;

  @ApiProperty({ enum: ["income", "expense"], example: "expense" })
  type: "income" | "expense";

  @ApiProperty({ example: 28.5 })
  amount: number;

  @ApiProperty({ example: "餐饮" })
  category: string;

  @ApiPropertyOptional({ nullable: true, example: "午餐" })
  note?: string | null;

  @ApiProperty({ format: "date", example: "2026-12-08" })
  transactionDate: string;

  @ApiProperty({ format: "date-time" })
  createdAt: string;

  @ApiProperty({ format: "date-time" })
  updatedAt: string;
}

export class TransactionListResponseDto {
  @ApiProperty({ type: [TransactionResponseDto] })
  items: TransactionResponseDto[];

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 20 })
  pageSize: number;

  @ApiProperty({ example: 125 })
  total: number;

  @ApiProperty({ example: 7 })
  totalPages: number;
}
