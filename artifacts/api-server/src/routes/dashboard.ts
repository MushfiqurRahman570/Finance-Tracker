import { Router } from "express";
import { db, transactionsTable, categoriesTable } from "@workspace/db";
import { eq, and, gte, lte, sql, desc } from "drizzle-orm";
import {
  GetCategoryBreakdownQueryParams,
  GetRecentTransactionsQueryParams,
  GetMonthDetailQueryParams,
} from "@workspace/api-zod";

const router = Router();

function getMonthRange(date: Date) {
  const start = new Date(date.getFullYear(), date.getMonth(), 1);
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  return {
    start: start.toISOString().split("T")[0],
    end: end.toISOString().split("T")[0],
  };
}

function formatDate(d: Date) {
  return d.toISOString().split("T")[0];
}

router.get("/summary", async (req, res) => {
  try {
    const now = new Date();
    const { start: currentStart, end: currentEnd } = getMonthRange(now);

    const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const { start: prevStart, end: prevEnd } = getMonthRange(prevMonth);

    const [currentRows, prevRows] = await Promise.all([
      db
        .select({
          type: transactionsTable.type,
          total: sql<string>`sum(amount::numeric)`,
          count: sql<string>`count(*)`,
        })
        .from(transactionsTable)
        .where(and(gte(transactionsTable.date, currentStart), lte(transactionsTable.date, currentEnd)))
        .groupBy(transactionsTable.type),
      db
        .select({
          type: transactionsTable.type,
          total: sql<string>`sum(amount::numeric)`,
        })
        .from(transactionsTable)
        .where(and(gte(transactionsTable.date, prevStart), lte(transactionsTable.date, prevEnd)))
        .groupBy(transactionsTable.type),
    ]);

    const current = { income: 0, expense: 0, count: 0 };
    for (const row of currentRows) {
      if (row.type === "income") {
        current.income = Number(row.total) || 0;
        current.count += Number(row.count) || 0;
      } else {
        current.expense = Number(row.total) || 0;
        current.count += Number(row.count) || 0;
      }
    }

    const prev = { income: 0, expense: 0 };
    for (const row of prevRows) {
      if (row.type === "income") prev.income = Number(row.total) || 0;
      else prev.expense = Number(row.total) || 0;
    }

    const incomeChange = prev.income === 0 ? 0 : ((current.income - prev.income) / prev.income) * 100;
    const expenseChange = prev.expense === 0 ? 0 : ((current.expense - prev.expense) / prev.expense) * 100;

    const monthLabel = now.toLocaleString("default", { month: "long", year: "numeric" });

    res.json({
      totalIncome: current.income,
      totalExpenses: current.expense,
      netBalance: current.income - current.expense,
      transactionCount: current.count,
      monthLabel,
      incomeChange: Math.round(incomeChange * 10) / 10,
      expenseChange: Math.round(expenseChange * 10) / 10,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get dashboard summary");
    res.status(500).json({ error: "Failed to get summary" });
  }
});

router.get("/monthly-trend", async (req, res) => {
  try {
    const now = new Date();
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        label: d.toLocaleString("default", { month: "short", year: "numeric" }),
        ...getMonthRange(d),
      });
    }

    const results = await Promise.all(
      months.map(async (m) => {
        const rows = await db
          .select({
            type: transactionsTable.type,
            total: sql<string>`sum(amount::numeric)`,
          })
          .from(transactionsTable)
          .where(and(gte(transactionsTable.date, m.start), lte(transactionsTable.date, m.end)))
          .groupBy(transactionsTable.type);

        let income = 0;
        let expenses = 0;
        for (const row of rows) {
          if (row.type === "income") income = Number(row.total) || 0;
          else expenses = Number(row.total) || 0;
        }

        return { month: m.label, income, expenses };
      })
    );

    res.json(results);
  } catch (err) {
    req.log.error({ err }, "Failed to get monthly trend");
    res.status(500).json({ error: "Failed to get monthly trend" });
  }
});

router.get("/category-breakdown", async (req, res) => {
  try {
    const params = GetCategoryBreakdownQueryParams.parse({
      type: req.query.type || "expense",
      month: req.query.month,
    });

    let startDate: string;
    let endDate: string;

    if (params.month) {
      const [year, month] = params.month.split("-").map(Number);
      const d = new Date(year, month - 1, 1);
      const range = getMonthRange(d);
      startDate = range.start;
      endDate = range.end;
    } else {
      const now = new Date();
      const range = getMonthRange(now);
      startDate = range.start;
      endDate = range.end;
    }

    const type = params.type ?? "expense";

    const rows = await db
      .select({
        categoryId: transactionsTable.categoryId,
        categoryName: categoriesTable.name,
        categoryColor: categoriesTable.color,
        total: sql<string>`sum(${transactionsTable.amount}::numeric)`,
        count: sql<string>`count(*)`,
      })
      .from(transactionsTable)
      .leftJoin(categoriesTable, eq(transactionsTable.categoryId, categoriesTable.id))
      .where(
        and(
          eq(transactionsTable.type, type),
          gte(transactionsTable.date, startDate),
          lte(transactionsTable.date, endDate)
        )
      )
      .groupBy(transactionsTable.categoryId, categoriesTable.name, categoriesTable.color);

    const grandTotal = rows.reduce((sum, r) => sum + (Number(r.total) || 0), 0);

    const breakdown = rows.map((r) => ({
      categoryId: r.categoryId ?? null,
      categoryName: r.categoryName ?? "Uncategorized",
      categoryColor: r.categoryColor ?? "#94a3b8",
      amount: Number(r.total) || 0,
      percentage: grandTotal === 0 ? 0 : Math.round(((Number(r.total) || 0) / grandTotal) * 1000) / 10,
      transactionCount: Number(r.count) || 0,
    }));

    breakdown.sort((a, b) => b.amount - a.amount);

    res.json(breakdown);
  } catch (err) {
    req.log.error({ err }, "Failed to get category breakdown");
    res.status(500).json({ error: "Failed to get category breakdown" });
  }
});

router.get("/recent", async (req, res) => {
  try {
    const params = GetRecentTransactionsQueryParams.parse({
      limit: req.query.limit ? Number(req.query.limit) : 5,
    });

    const limit = params.limit ?? 5;

    const rows = await db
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
      .orderBy(desc(transactionsTable.date))
      .limit(limit);

    res.json(
      rows.map((r) => ({
        id: r.id,
        type: r.type,
        amount: Number(r.amount),
        description: r.description,
        date: r.date,
        categoryId: r.categoryId ?? null,
        categoryName: r.categoryName ?? null,
        categoryColor: r.categoryColor ?? null,
        categoryIcon: r.categoryIcon ?? null,
        isRecurring: r.isRecurring,
        recurringInterval: r.recurringInterval ?? null,
        notes: r.notes ?? null,
        createdAt: r.createdAt.toISOString(),
      }))
    );
  } catch (err) {
    req.log.error({ err }, "Failed to get recent transactions");
    res.status(500).json({ error: "Failed to get recent transactions" });
  }
});

async function getCategoryBreakdownForRange(type: string, startDate: string, endDate: string) {
  const rows = await db
    .select({
      categoryId: transactionsTable.categoryId,
      categoryName: categoriesTable.name,
      categoryColor: categoriesTable.color,
      total: sql<string>`sum(${transactionsTable.amount}::numeric)`,
      count: sql<string>`count(*)`,
    })
    .from(transactionsTable)
    .leftJoin(categoriesTable, eq(transactionsTable.categoryId, categoriesTable.id))
    .where(
      and(
        eq(transactionsTable.type, type),
        gte(transactionsTable.date, startDate),
        lte(transactionsTable.date, endDate)
      )
    )
    .groupBy(transactionsTable.categoryId, categoriesTable.name, categoriesTable.color);

  const grandTotal = rows.reduce((sum, r) => sum + (Number(r.total) || 0), 0);
  return rows
    .map((r) => ({
      categoryId: r.categoryId ?? null,
      categoryName: r.categoryName ?? "Uncategorized",
      categoryColor: r.categoryColor ?? "#94a3b8",
      amount: Number(r.total) || 0,
      percentage: grandTotal === 0 ? 0 : Math.round(((Number(r.total) || 0) / grandTotal) * 1000) / 10,
      transactionCount: Number(r.count) || 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

router.get("/monthly-history", async (req, res) => {
  try {
    const distinctMonths = await db
      .selectDistinct({ monthKey: sql<string>`to_char(date::date, 'YYYY-MM')` })
      .from(transactionsTable)
      .orderBy(sql`to_char(date::date, 'YYYY-MM') desc`);

    if (distinctMonths.length === 0) {
      return void res.json([]);
    }

    const results = await Promise.all(
      distinctMonths.map(async ({ monthKey }) => {
        const [year, month] = monthKey.split("-").map(Number);
        const d = new Date(year, month - 1, 1);
        const { start, end } = getMonthRange(d);

        const prevD = new Date(year, month - 2, 1);
        const { start: prevStart, end: prevEnd } = getMonthRange(prevD);

        const [currentRows, prevRows] = await Promise.all([
          db
            .select({
              type: transactionsTable.type,
              total: sql<string>`sum(amount::numeric)`,
              count: sql<string>`count(*)`,
            })
            .from(transactionsTable)
            .where(and(gte(transactionsTable.date, start), lte(transactionsTable.date, end)))
            .groupBy(transactionsTable.type),
          db
            .select({
              type: transactionsTable.type,
              total: sql<string>`sum(amount::numeric)`,
            })
            .from(transactionsTable)
            .where(and(gte(transactionsTable.date, prevStart), lte(transactionsTable.date, prevEnd)))
            .groupBy(transactionsTable.type),
        ]);

        const current = { income: 0, expense: 0, count: 0 };
        for (const row of currentRows) {
          if (row.type === "income") {
            current.income = Number(row.total) || 0;
            current.count += Number(row.count) || 0;
          } else {
            current.expense = Number(row.total) || 0;
            current.count += Number(row.count) || 0;
          }
        }
        const prev = { income: 0, expense: 0 };
        for (const row of prevRows) {
          if (row.type === "income") prev.income = Number(row.total) || 0;
          else prev.expense = Number(row.total) || 0;
        }

        const incomeChange = prev.income === 0 ? 0 : ((current.income - prev.income) / prev.income) * 100;
        const expenseChange = prev.expense === 0 ? 0 : ((current.expense - prev.expense) / prev.expense) * 100;

        const monthLabel = d.toLocaleString("default", { month: "long", year: "numeric" });

        return {
          monthKey,
          monthLabel,
          totalIncome: current.income,
          totalExpenses: current.expense,
          netBalance: current.income - current.expense,
          transactionCount: current.count,
          incomeChange: Math.round(incomeChange * 10) / 10,
          expenseChange: Math.round(expenseChange * 10) / 10,
        };
      })
    );

    res.json(results);
  } catch (err) {
    req.log.error({ err }, "Failed to get monthly history");
    res.status(500).json({ error: "Failed to get monthly history" });
  }
});

router.get("/month-detail", async (req, res) => {
  try {
    const { month } = GetMonthDetailQueryParams.parse({ month: req.query.month });

    const [year, mon] = month.split("-").map(Number);
    const d = new Date(year, mon - 1, 1);
    const { start, end } = getMonthRange(d);

    const prevD = new Date(year, mon - 2, 1);
    const { start: prevStart, end: prevEnd } = getMonthRange(prevD);

    const [currentRows, prevRows, txRows] = await Promise.all([
      db
        .select({
          type: transactionsTable.type,
          total: sql<string>`sum(amount::numeric)`,
          count: sql<string>`count(*)`,
        })
        .from(transactionsTable)
        .where(and(gte(transactionsTable.date, start), lte(transactionsTable.date, end)))
        .groupBy(transactionsTable.type),
      db
        .select({
          type: transactionsTable.type,
          total: sql<string>`sum(amount::numeric)`,
        })
        .from(transactionsTable)
        .where(and(gte(transactionsTable.date, prevStart), lte(transactionsTable.date, prevEnd)))
        .groupBy(transactionsTable.type),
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
        .where(and(gte(transactionsTable.date, start), lte(transactionsTable.date, end)))
        .orderBy(desc(transactionsTable.date)),
    ]);

    const current = { income: 0, expense: 0, count: 0 };
    for (const row of currentRows) {
      if (row.type === "income") {
        current.income = Number(row.total) || 0;
        current.count += Number(row.count) || 0;
      } else {
        current.expense = Number(row.total) || 0;
        current.count += Number(row.count) || 0;
      }
    }
    const prev = { income: 0, expense: 0 };
    for (const row of prevRows) {
      if (row.type === "income") prev.income = Number(row.total) || 0;
      else prev.expense = Number(row.total) || 0;
    }

    const incomeChange = prev.income === 0 ? 0 : ((current.income - prev.income) / prev.income) * 100;
    const expenseChange = prev.expense === 0 ? 0 : ((current.expense - prev.expense) / prev.expense) * 100;
    const monthLabel = d.toLocaleString("default", { month: "long", year: "numeric" });

    const [expenseBreakdown, incomeBreakdown] = await Promise.all([
      getCategoryBreakdownForRange("expense", start, end),
      getCategoryBreakdownForRange("income", start, end),
    ]);

    res.json({
      monthKey: month,
      monthLabel,
      totalIncome: current.income,
      totalExpenses: current.expense,
      netBalance: current.income - current.expense,
      transactionCount: current.count,
      incomeChange: Math.round(incomeChange * 10) / 10,
      expenseChange: Math.round(expenseChange * 10) / 10,
      expenseBreakdown,
      incomeBreakdown,
      transactions: txRows.map((r) => ({
        id: r.id,
        type: r.type,
        amount: Number(r.amount),
        description: r.description,
        date: r.date,
        categoryId: r.categoryId ?? null,
        categoryName: r.categoryName ?? null,
        categoryColor: r.categoryColor ?? null,
        categoryIcon: r.categoryIcon ?? null,
        isRecurring: r.isRecurring,
        recurringInterval: r.recurringInterval ?? null,
        notes: r.notes ?? null,
        createdAt: r.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get month detail");
    res.status(500).json({ error: "Failed to get month detail" });
  }
});

export default router;
