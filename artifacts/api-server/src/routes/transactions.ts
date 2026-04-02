import { Router } from "express";
import { db, transactionsTable, categoriesTable } from "@workspace/db";
import { eq, and, gte, lte, like, or, sql, desc } from "drizzle-orm";
import {
  CreateTransactionBody,
  UpdateTransactionParams,
  UpdateTransactionBody,
  DeleteTransactionParams,
  GetTransactionParams,
  ListTransactionsQueryParams,
  ExportTransactionsQueryParams,
} from "@workspace/api-zod";

const router = Router();

function buildFilters(params: {
  type?: string;
  categoryId?: number;
  startDate?: string;
  endDate?: string;
  search?: string;
}) {
  const filters = [];
  if (params.type) filters.push(eq(transactionsTable.type, params.type));
  if (params.categoryId) filters.push(eq(transactionsTable.categoryId, params.categoryId));
  if (params.startDate) filters.push(gte(transactionsTable.date, params.startDate));
  if (params.endDate) filters.push(lte(transactionsTable.date, params.endDate));
  if (params.search) {
    filters.push(like(transactionsTable.description, `%${params.search}%`));
  }
  return filters;
}

function mapTransaction(t: typeof transactionsTable.$inferSelect & {
  categoryName?: string | null;
  categoryColor?: string | null;
  categoryIcon?: string | null;
}) {
  return {
    id: t.id,
    type: t.type,
    amount: Number(t.amount),
    description: t.description,
    date: t.date,
    categoryId: t.categoryId ?? null,
    categoryName: t.categoryName ?? null,
    categoryColor: t.categoryColor ?? null,
    categoryIcon: t.categoryIcon ?? null,
    isRecurring: t.isRecurring,
    recurringInterval: t.recurringInterval ?? null,
    notes: t.notes ?? null,
    createdAt: t.createdAt.toISOString(),
  };
}

router.get("/export", async (req, res) => {
  try {
    const params = ExportTransactionsQueryParams.parse({
      type: req.query.type,
      categoryId: req.query.categoryId ? Number(req.query.categoryId) : undefined,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    });

    const filters = buildFilters(params);

    const rows = await db
      .select({
        id: transactionsTable.id,
        type: transactionsTable.type,
        amount: transactionsTable.amount,
        description: transactionsTable.description,
        date: transactionsTable.date,
        categoryName: categoriesTable.name,
        isRecurring: transactionsTable.isRecurring,
        recurringInterval: transactionsTable.recurringInterval,
        notes: transactionsTable.notes,
        createdAt: transactionsTable.createdAt,
      })
      .from(transactionsTable)
      .leftJoin(categoriesTable, eq(transactionsTable.categoryId, categoriesTable.id))
      .where(filters.length > 0 ? and(...filters) : undefined)
      .orderBy(desc(transactionsTable.date));

    const headers = ["ID", "Type", "Amount", "Description", "Date", "Category", "Recurring", "Interval", "Notes", "Created At"];
    const csvRows = [
      headers.join(","),
      ...rows.map((r) =>
        [
          r.id,
          r.type,
          r.amount,
          `"${(r.description || "").replace(/"/g, '""')}"`,
          r.date,
          `"${(r.categoryName || "").replace(/"/g, '""')}"`,
          r.isRecurring ? "Yes" : "No",
          r.recurringInterval || "",
          `"${(r.notes || "").replace(/"/g, '""')}"`,
          r.createdAt.toISOString(),
        ].join(",")
      ),
    ];

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=transactions.csv");
    res.send(csvRows.join("\n"));
  } catch (err) {
    req.log.error({ err }, "Failed to export transactions");
    res.status(500).json({ error: "Failed to export" });
  }
});

router.get("/", async (req, res) => {
  try {
    const params = ListTransactionsQueryParams.parse({
      type: req.query.type,
      categoryId: req.query.categoryId ? Number(req.query.categoryId) : undefined,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
      search: req.query.search,
      page: req.query.page ? Number(req.query.page) : 1,
      pageSize: req.query.pageSize ? Number(req.query.pageSize) : 20,
    });

    const filters = buildFilters(params);
    const whereClause = filters.length > 0 ? and(...filters) : undefined;

    const page = params.page ?? 1;
    const pageSize = params.pageSize ?? 20;
    const offset = (page - 1) * pageSize;

    const [rows, countResult] = await Promise.all([
      db
        .select({
          id: transactionsTable.id,
          type: transactionsTable.type,
          amount: transactionsTable.amount,
          description: transactionsTable.description,
          date: transactionsTable.date,
          categoryId: transactionsTable.categoryId,
          categoryName: categoriesTable.name,
          categoryColor: categoriesTable.color,
          categoryIcon: categoriesTable.icon,
          isRecurring: transactionsTable.isRecurring,
          recurringInterval: transactionsTable.recurringInterval,
          notes: transactionsTable.notes,
          createdAt: transactionsTable.createdAt,
        })
        .from(transactionsTable)
        .leftJoin(categoriesTable, eq(transactionsTable.categoryId, categoriesTable.id))
        .where(whereClause)
        .orderBy(desc(transactionsTable.date))
        .limit(pageSize)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)` })
        .from(transactionsTable)
        .where(whereClause),
    ]);

    const total = Number(countResult[0].count);

    res.json({
      data: rows.map(mapTransaction),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to list transactions");
    res.status(500).json({ error: "Failed to list transactions" });
  }
});

router.post("/", async (req, res) => {
  try {
    const body = CreateTransactionBody.parse(req.body);
    const [tx] = await db
      .insert(transactionsTable)
      .values({
        type: body.type,
        amount: String(body.amount),
        description: body.description,
        date: body.date,
        categoryId: body.categoryId ?? null,
        isRecurring: body.isRecurring,
        recurringInterval: body.recurringInterval ?? null,
        notes: body.notes ?? null,
      })
      .returning();

    let categoryName: string | null = null;
    let categoryColor: string | null = null;
    let categoryIcon: string | null = null;

    if (tx.categoryId) {
      const [cat] = await db.select().from(categoriesTable).where(eq(categoriesTable.id, tx.categoryId));
      if (cat) {
        categoryName = cat.name;
        categoryColor = cat.color;
        categoryIcon = cat.icon;
      }
    }

    res.status(201).json(mapTransaction({ ...tx, categoryName, categoryColor, categoryIcon }));
  } catch (err) {
    req.log.error({ err }, "Failed to create transaction");
    res.status(500).json({ error: "Failed to create transaction" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const { id } = GetTransactionParams.parse({ id: Number(req.params.id) });
    const [row] = await db
      .select({
        id: transactionsTable.id,
        type: transactionsTable.type,
        amount: transactionsTable.amount,
        description: transactionsTable.description,
        date: transactionsTable.date,
        categoryId: transactionsTable.categoryId,
        categoryName: categoriesTable.name,
        categoryColor: categoriesTable.color,
        categoryIcon: categoriesTable.icon,
        isRecurring: transactionsTable.isRecurring,
        recurringInterval: transactionsTable.recurringInterval,
        notes: transactionsTable.notes,
        createdAt: transactionsTable.createdAt,
      })
      .from(transactionsTable)
      .leftJoin(categoriesTable, eq(transactionsTable.categoryId, categoriesTable.id))
      .where(eq(transactionsTable.id, id));

    if (!row) return void res.status(404).json({ error: "Transaction not found" });
    res.json(mapTransaction(row));
  } catch (err) {
    req.log.error({ err }, "Failed to get transaction");
    res.status(500).json({ error: "Failed to get transaction" });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const { id } = UpdateTransactionParams.parse({ id: Number(req.params.id) });
    const body = UpdateTransactionBody.parse(req.body);

    const [tx] = await db
      .update(transactionsTable)
      .set({
        type: body.type,
        amount: body.amount !== undefined ? String(body.amount) : undefined,
        description: body.description,
        date: body.date,
        categoryId: body.categoryId ?? null,
        isRecurring: body.isRecurring,
        recurringInterval: body.recurringInterval ?? null,
        notes: body.notes ?? null,
      })
      .where(eq(transactionsTable.id, id))
      .returning();

    if (!tx) return void res.status(404).json({ error: "Transaction not found" });

    let categoryName: string | null = null;
    let categoryColor: string | null = null;
    let categoryIcon: string | null = null;

    if (tx.categoryId) {
      const [cat] = await db.select().from(categoriesTable).where(eq(categoriesTable.id, tx.categoryId));
      if (cat) {
        categoryName = cat.name;
        categoryColor = cat.color;
        categoryIcon = cat.icon;
      }
    }

    res.json(mapTransaction({ ...tx, categoryName, categoryColor, categoryIcon }));
  } catch (err) {
    req.log.error({ err }, "Failed to update transaction");
    res.status(500).json({ error: "Failed to update transaction" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const { id } = DeleteTransactionParams.parse({ id: Number(req.params.id) });
    await db.delete(transactionsTable).where(eq(transactionsTable.id, id));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to delete transaction");
    res.status(500).json({ error: "Failed to delete transaction" });
  }
});

export default router;
