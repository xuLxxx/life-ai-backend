import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { SupabaseService } from "../supabase/supabase.service.js";
import type { SupabaseUser } from "../supabase/supabase-auth.js";
import type {
  CreateTransactionDto,
  ListTransactionsDto,
  UpdateTransactionDto,
} from "./transactions.schemas.js";

const transactionColumns =
  "id, amount, type, category, note, transaction_date, created_at, updated_at";

@Injectable()
export class TransactionsService {
  constructor(private readonly supabase: SupabaseService) {}

  async list(user: SupabaseUser, token: string, query: ListTransactionsDto) {
    const from = (query.page - 1) * query.pageSize;
    const to = from + query.pageSize - 1;
    let request = this.supabase
      .forUser(token)
      .from("transactions")
      .select(transactionColumns, { count: "exact" })
      .eq("user_id", user.id)
      .order("transaction_date", { ascending: false })
      .order("created_at", { ascending: false });

    if (query.type) request = request.eq("type", query.type);
    if (query.category) request = request.eq("category", query.category);
    if (query.startDate)
      request = request.gte("transaction_date", query.startDate);
    if (query.endDate) request = request.lte("transaction_date", query.endDate);

    const { data, error, count } = await request.range(from, to);
    if (error) throw new BadRequestException(error.message);

    const total = count ?? 0;
    return {
      items: (data ?? []).map((row) => this.mapTransaction(row)),
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    };
  }

  async get(user: SupabaseUser, token: string, id: string) {
    const { data, error } = await this.supabase
      .forUser(token)
      .from("transactions")
      .select(transactionColumns)
      .eq("user_id", user.id)
      .eq("id", id)
      .maybeSingle();
    if (error) throw new BadRequestException(error.message);
    if (!data) throw new NotFoundException("记账记录不存在");
    return this.mapTransaction(data);
  }

  async create(user: SupabaseUser, token: string, dto: CreateTransactionDto) {
    const { data, error } = await this.supabase
      .forUser(token)
      .from("transactions")
      .insert({
        user_id: user.id,
        amount: dto.amount,
        type: dto.type,
        category: dto.category,
        note: dto.note ?? null,
        transaction_date: dto.transactionDate,
      })
      .select(transactionColumns)
      .single();
    if (error) throw new BadRequestException(error.message);
    return this.mapTransaction(data);
  }

  async update(
    user: SupabaseUser,
    token: string,
    id: string,
    dto: UpdateTransactionDto,
  ) {
    const update = {
      ...(dto.amount !== undefined && { amount: dto.amount }),
      ...(dto.type !== undefined && { type: dto.type }),
      ...(dto.category !== undefined && { category: dto.category }),
      ...(dto.note !== undefined && { note: dto.note }),
      ...(dto.transactionDate !== undefined && {
        transaction_date: dto.transactionDate,
      }),
      updated_at: new Date().toISOString(),
    };
    const { data, error } = await this.supabase
      .forUser(token)
      .from("transactions")
      .update(update)
      .eq("user_id", user.id)
      .eq("id", id)
      .select(transactionColumns)
      .maybeSingle();
    if (error) throw new BadRequestException(error.message);
    if (!data) throw new NotFoundException("记账记录不存在");
    return this.mapTransaction(data);
  }

  async remove(user: SupabaseUser, token: string, id: string) {
    const { data, error } = await this.supabase
      .forUser(token)
      .from("transactions")
      .delete()
      .eq("user_id", user.id)
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error) throw new BadRequestException(error.message);
    if (!data) throw new NotFoundException("记账记录不存在");
    return { message: "记账记录已删除" };
  }

  private mapTransaction(row: Record<string, unknown>) {
    return {
      id: row.id,
      amount: Number(row.amount),
      type: row.type,
      category: row.category,
      note: row.note,
      transactionDate: row.transaction_date,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
