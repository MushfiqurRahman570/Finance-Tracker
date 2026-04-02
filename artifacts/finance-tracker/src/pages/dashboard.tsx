import {
  useGetDashboardSummary,
  useGetMonthlyTrend,
  useGetCategoryBreakdown,
  useGetRecentTransactions,
  getGetDashboardSummaryQueryKey,
  getGetMonthlyTrendQueryKey,
  getGetCategoryBreakdownQueryKey,
  getGetRecentTransactionsQueryKey
} from "@workspace/api-client-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { formatCurrency, formatDate, formatPercent } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowDownRight, ArrowUpRight, Wallet, ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { buttonVariants } from "@/components/ui/button";

export default function Dashboard() {
  const { data: summary, isLoading: isLoadingSummary } = useGetDashboardSummary({ query: { queryKey: getGetDashboardSummaryQueryKey() } });
  const { data: trend, isLoading: isLoadingTrend } = useGetMonthlyTrend({ query: { queryKey: getGetMonthlyTrendQueryKey() } });
  const { data: breakdown, isLoading: isLoadingBreakdown } = useGetCategoryBreakdown({ type: "expense" }, { query: { queryKey: getGetCategoryBreakdownQueryKey({ type: "expense" }) } });
  const { data: recent, isLoading: isLoadingRecent } = useGetRecentTransactions({ limit: 5 }, { query: { queryKey: getGetRecentTransactionsQueryKey({ limit: 5 }) } });

  return (
    <div className="space-y-8 pb-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Dashboard</h1>
        <p className="text-muted-foreground mt-1">Your financial overview for {summary?.monthLabel || "this month"}.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {isLoadingSummary || !summary ? (
          <>
            <Skeleton className="h-32 rounded-xl" />
            <Skeleton className="h-32 rounded-xl" />
            <Skeleton className="h-32 rounded-xl" />
          </>
        ) : (
          <>
            <Card className="border-l-4 border-l-green-500 shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Total Income</CardTitle>
                <div className="h-8 w-8 rounded-full bg-green-500/10 flex items-center justify-center">
                  <ArrowDownRight className="h-4 w-4 text-green-600" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-foreground">{formatCurrency(summary.totalIncome)}</div>
                <p className={`text-xs mt-1 font-medium ${summary.incomeChange >= 0 ? "text-green-600" : "text-red-500"}`}>
                  {summary.incomeChange > 0 ? "+" : ""}{formatPercent(summary.incomeChange)} <span className="text-muted-foreground font-normal">from last month</span>
                </p>
              </CardContent>
            </Card>

            <Card className="border-l-4 border-l-amber-500 shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Total Expenses</CardTitle>
                <div className="h-8 w-8 rounded-full bg-amber-500/10 flex items-center justify-center">
                  <ArrowUpRight className="h-4 w-4 text-amber-600" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-foreground">{formatCurrency(summary.totalExpenses)}</div>
                <p className={`text-xs mt-1 font-medium ${summary.expenseChange >= 0 ? "text-red-500" : "text-green-600"}`}>
                  {summary.expenseChange > 0 ? "+" : ""}{formatPercent(summary.expenseChange)} <span className="text-muted-foreground font-normal">from last month</span>
                </p>
              </CardContent>
            </Card>

            <Card className="border-l-4 border-l-blue-500 shadow-sm bg-slate-900 text-white dark:bg-slate-800">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-slate-300">Net Balance</CardTitle>
                <div className="h-8 w-8 rounded-full bg-blue-500/20 flex items-center justify-center">
                  <Wallet className="h-4 w-4 text-blue-400" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(summary.netBalance)}</div>
                <p className="text-xs mt-1 text-slate-400">
                  {summary.transactionCount} transactions this month
                </p>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 shadow-sm">
          <CardHeader>
            <CardTitle>Cash Flow</CardTitle>
            <CardDescription>Income vs Expenses over the last 6 months</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingTrend || !trend ? (
              <Skeleton className="h-[300px] w-full" />
            ) : trend.length === 0 ? (
               <div className="h-[300px] flex items-center justify-center text-muted-foreground text-sm">No data available.</div>
            ) : (
              <div className="h-[300px] w-full mt-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trend} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                    <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tickFormatter={(value) => `$${value}`} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} dx={-10} />
                    <RechartsTooltip 
                      cursor={{ fill: 'hsl(var(--muted))' }}
                      contentStyle={{ backgroundColor: 'hsl(var(--card))', borderRadius: '8px', border: '1px solid hsl(var(--border))', color: 'hsl(var(--foreground))' }}
                      formatter={(value: number) => formatCurrency(value)}
                    />
                    <Bar dataKey="income" name="Income" fill="hsl(var(--income))" radius={[4, 4, 0, 0]} maxBarSize={40} />
                    <Bar dataKey="expenses" name="Expenses" fill="hsl(var(--expense))" radius={[4, 4, 0, 0]} maxBarSize={40} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>Expense Breakdown</CardTitle>
            <CardDescription>Where your money went this month</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center">
            {isLoadingBreakdown || !breakdown ? (
              <Skeleton className="h-[300px] w-full rounded-full" />
            ) : breakdown.length === 0 ? (
              <div className="h-[300px] flex items-center justify-center text-muted-foreground text-sm">No expenses this month.</div>
            ) : (
              <div className="h-[250px] w-full relative mb-4">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={breakdown}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={2}
                      dataKey="amount"
                      nameKey="categoryName"
                    >
                      {breakdown.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.categoryColor || `hsl(var(--chart-${(index % 5) + 1}))`} />
                      ))}
                    </Pie>
                    <RechartsTooltip 
                      formatter={(value: number) => formatCurrency(value)}
                      contentStyle={{ backgroundColor: 'hsl(var(--card))', borderRadius: '8px', border: '1px solid hsl(var(--border))', color: 'hsl(var(--foreground))' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-xs text-muted-foreground font-medium">Total</span>
                  <span className="text-lg font-bold text-foreground">
                    {formatCurrency(breakdown.reduce((sum, item) => sum + item.amount, 0))}
                  </span>
                </div>
              </div>
            )}
            {breakdown && breakdown.length > 0 && (
              <div className="w-full space-y-2 max-h-[120px] overflow-y-auto pr-2">
                {breakdown.map((item, i) => (
                  <div key={i} className="flex items-center justify-between text-sm">
                    <div className="flex items-center">
                      <div className="w-3 h-3 rounded-full mr-2" style={{ backgroundColor: item.categoryColor || `hsl(var(--chart-${(i % 5) + 1}))` }} />
                      <span className="truncate max-w-[120px]" title={item.categoryName}>{item.categoryName}</span>
                    </div>
                    <span className="font-medium">{formatPercent(item.percentage * 100)}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Recent Transactions</CardTitle>
            <CardDescription>Your latest financial activity</CardDescription>
          </div>
          <Link href="/transactions" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            View All <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </CardHeader>
        <CardContent>
          {isLoadingRecent || !recent ? (
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}
            </div>
          ) : recent.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No recent transactions.
            </div>
          ) : (
            <div className="space-y-3">
              {recent.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between p-3 rounded-lg hover:bg-muted/50 transition-colors border border-transparent hover:border-border">
                  <div className="flex items-center gap-4">
                    <div className={`h-10 w-10 rounded-full flex items-center justify-center ${tx.type === 'income' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'}`}>
                      {tx.type === 'income' ? <ArrowDownRight className="h-5 w-5" /> : <ArrowUpRight className="h-5 w-5" />}
                    </div>
                    <div>
                      <p className="font-medium text-foreground">{tx.description}</p>
                      <div className="flex items-center text-xs text-muted-foreground mt-0.5 space-x-2">
                        <span>{formatDate(tx.date)}</span>
                        {tx.categoryName && (
                          <>
                            <span>•</span>
                            <span className="flex items-center">
                              <div className="w-2 h-2 rounded-full mr-1.5" style={{ backgroundColor: tx.categoryColor || '#ccc' }} />
                              {tx.categoryName}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className={`font-semibold ${tx.type === 'income' ? 'text-green-600 dark:text-green-400' : 'text-foreground'}`}>
                    {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}