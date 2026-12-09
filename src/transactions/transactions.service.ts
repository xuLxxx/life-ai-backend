import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Decimal } from "decimal.js";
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

  async summarize(
    user: SupabaseUser,
    token: string,
    query: Pick<
      ListTransactionsDto,
      "type" | "category" | "startDate" | "endDate"
    >,
  ) {
    const pageSize = 500;
    let from = 0;
    let total = 0;
    let expenseTotal = new Decimal(0);
    let incomeTotal = new Decimal(0);
    const categories = new Map<
      string,
      { count: number; income: Decimal; expense: Decimal }
    >();

    while (true) {
      let request = this.supabase
        .forUser(token)
        .from("transactions")
        .select("amount, type, category", { count: "exact" })
        .eq("user_id", user.id)
        .order("transaction_date", { ascending: false })
        .order("created_at", { ascending: false });

      if (query.type) request = request.eq("type", query.type);
      if (query.category) request = request.eq("category", query.category);
      if (query.startDate)
        request = request.gte("transaction_date", query.startDate);
      if (query.endDate)
        request = request.lte("transaction_date", query.endDate);

      const { data, error, count } = await request.range(
        from,
        from + pageSize - 1,
      );
      if (error) throw new BadRequestException(error.message);
      if (from === 0) total = count ?? 0;

      const rows = data ?? [];
      for (const row of rows) {
        const amount = new Decimal(String(row.amount));
        const type = row.type === "income" ? "income" : "expense";
        if (type === "income") incomeTotal = incomeTotal.plus(amount);
        else expenseTotal = expenseTotal.plus(amount);

        const category = String(row.category);
        const item = categories.get(category) ?? {
          count: 0,
          income: new Decimal(0),
          expense: new Decimal(0),
        };
        item.count += 1;
        item[type] = item[type].plus(amount);
        categories.set(category, item);
      }

      if (rows.length < pageSize) break;
      from += pageSize;
    }

    return {
      count: total,
      income: Number(incomeTotal.toFixed(2)),
      expense: Number(expenseTotal.toFixed(2)),
      net: Number(incomeTotal.minus(expenseTotal).toFixed(2)),
      categories: [...categories.entries()]
        .map(([category, value]) => ({
          category,
          count: value.count,
          income: Number(value.income.toFixed(2)),
          expense: Number(value.expense.toFixed(2)),
        }))
        .sort(
          (a, b) =>
            new Decimal(b.expense).minus(a.expense).comparedTo(0) ||
            new Decimal(b.income).minus(a.income).comparedTo(0),
        ),
    };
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
