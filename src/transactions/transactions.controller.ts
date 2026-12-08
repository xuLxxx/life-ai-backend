import { CurrentUser } from "@nestjs/authentication";
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { ApiCreatedEnvelope, ApiOkEnvelope } from "../common/swagger.js";
import { AccessToken } from "../profile/access-token.decorator.js";
import type { SupabaseUser } from "../supabase/supabase-auth.js";
import {
  TransactionListResponseDto,
  TransactionResponseDto,
} from "./transactions.responses.js";
import {
  type CreateTransactionDto,
  createTransactionSchema,
  type ListTransactionsDto,
  listTransactionsSchema,
  type UpdateTransactionDto,
  updateTransactionSchema,
} from "./transactions.schemas.js";
import { TransactionsService } from "./transactions.service.js";

@ApiTags("transactions")
@ApiBearerAuth()
@Controller("transactions")
export class TransactionsController {
  constructor(private readonly transactions: TransactionsService) {}

  @Get()
  @ApiOperation({ summary: "分页查询当前用户的记账记录" })
  @ApiOkEnvelope(TransactionListResponseDto)
  list(
    @CurrentUser() user: SupabaseUser,
    @AccessToken() token: string,
    @Query({ schema: listTransactionsSchema }) query: ListTransactionsDto,
  ) {
    return this.transactions.list(user, token, query);
  }

  @Get(":id")
  @ApiOperation({ summary: "查询单条记账记录" })
  @ApiOkEnvelope(TransactionResponseDto)
  get(
    @CurrentUser() user: SupabaseUser,
    @AccessToken() token: string,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.transactions.get(user, token, id);
  }

  @Post()
  @ApiOperation({ summary: "创建记账记录" })
  @ApiCreatedEnvelope(TransactionResponseDto)
  create(
    @CurrentUser() user: SupabaseUser,
    @AccessToken() token: string,
    @Body({ schema: createTransactionSchema }) dto: CreateTransactionDto,
  ) {
    return this.transactions.create(user, token, dto);
  }

  @Patch(":id")
  @ApiOperation({ summary: "修改记账记录" })
  @ApiOkEnvelope(TransactionResponseDto)
  update(
    @CurrentUser() user: SupabaseUser,
    @AccessToken() token: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body({ schema: updateTransactionSchema }) dto: UpdateTransactionDto,
  ) {
    return this.transactions.update(user, token, id, dto);
  }

  @Delete(":id")
  @ApiOperation({ summary: "删除记账记录" })
  @ApiOkEnvelope({ type: "null", nullable: true })
  remove(
    @CurrentUser() user: SupabaseUser,
    @AccessToken() token: string,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.transactions.remove(user, token, id);
  }
}
