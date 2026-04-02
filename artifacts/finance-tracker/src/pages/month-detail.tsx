import { Link, useParams } from "wouter";
import { 
  useGetMonthDetail, 
  getGetMonthDetailQueryKey 
} from "@workspace/api-client-react";
import { formatCurrency, formatPercent, formatDate } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, ArrowDownRight, ArrowUpRight, Wallet, PieChart as PieChartIcon } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip } from "recharts";

export default function MonthDetail() {
  const params = useParams();
  const monthKey = params.monthKey || "";

  const { data: detail, isLoading } = useGetMonthDetail(
    { month: monthKey },
    { 
      query: { 
        queryKey: getGetMonthDetailQueryKey({ month: monthKey }), 
        enabled: !!monthKey 
      } 
    }
  );

  if (isLoading || !detail) {
    return (
      <div className="space-y-6 animate-in fade-in duration-500">
        <Skeleton className="h-10 w-32" />
        <Skeleton className="h-12 w-64" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-[400px] rounded-xl" />
          <Skeleton className="h-[400px] rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <Link href="/history" className="inline-flex items-center text-sm font-medium text-muted-foreground hover:text-foreground mb-4 transition-colors">
          <ArrowLeft className="h-4 w-4 mr-1" />
          Back to History
        </Link>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">{detail.monthLabel}</h1>
        <p className="text-muted-foreground mt-1">Detailed breakdown of your financial activity.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="border-l-4 border-l-green-500 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Income</CardTitle>
            <div className="h-8 w-8 rounded-full bg-green-500/10 flex items-center justify-center">
              <ArrowDownRight className="h-4 w-4 text-green-600" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{formatCurrency(detail.totalIncome)}</div>
            <p className={`text-xs mt-1 font-medium ${detail.incomeChange >= 0 ? "text-green-600" : "text-red-500"}`}>
              {detail.incomeChange > 0 ? "+" : ""}{formatPercent(detail.incomeChange)} <span className="text-muted-foreground font-normal">from last month</span>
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
            <div className="text-2xl font-bold text-foreground">{formatCurrency(detail.totalExpenses)}</div>
            <p className={`text-xs mt-1 font-medium ${detail.expenseChange >= 0 ? "text-red-500" : "text-green-600"}`}>
              {detail.expenseChange > 0 ? "+" : ""}{formatPercent(detail.expenseChange)} <span className="text-muted-foreground font-normal">from last month</span>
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
            <div className="text-2xl font-bold">{formatCurrency(detail.netBalance)}</div>
            <p className="text-xs mt-1 text-slate-400">
              {detail.transactionCount} transactions this month
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>Expense Breakdown</CardTitle>
            <CardDescription>Where your money went in {detail.monthLabel}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center">
            {detail.expenseBreakdown.length === 0 ? (
              <div className="h-[300px] flex flex-col items-center justify-center text-muted-foreground">
                <PieChartIcon className="h-12 w-12 mb-2 opacity-20" />
                <span className="text-sm">No expenses recorded.</span>
              </div>
            ) : (
              <>
                <div className="h-[250px] w-full relative mb-6">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={detail.expenseBreakdown}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={2}
                        dataKey="amount"
                        nameKey="categoryName"
                      >
                        {detail.expenseBreakdown.map((entry, index) => (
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
                      {formatCurrency(detail.totalExpenses)}
                    </span>
                  </div>
                </div>
                <div className="w-full space-y-2 max-h-[160px] overflow-y-auto pr-2">
                  {detail.expenseBreakdown.map((item, i) => (
                    <div key={i} className="flex items-center justify-between text-sm p-2 rounded hover:bg-muted/50">
                      <div className="flex items-center gap-3">
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.categoryColor || `hsl(var(--chart-${(i % 5) + 1}))` }} />
                        <div>
                          <p className="font-medium text-foreground">{item.categoryName}</p>
                          <p className="text-xs text-muted-foreground">{item.transactionCount} transactions</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-medium text-foreground">{formatCurrency(item.amount)}</p>
                        <p className="text-xs text-muted-foreground">{formatPercent(item.percentage * 100)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>Income Breakdown</CardTitle>
            <CardDescription>Income sources for {detail.monthLabel}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center">
            {detail.incomeBreakdown.length === 0 ? (
              <div className="h-[300px] flex flex-col items-center justify-center text-muted-foreground">
                <PieChartIcon className="h-12 w-12 mb-2 opacity-20" />
                <span className="text-sm">No income recorded.</span>
              </div>
            ) : (
              <>
                <div className="h-[250px] w-full relative mb-6">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={detail.incomeBreakdown}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={2}
                        dataKey="amount"
                        nameKey="categoryName"
                      >
                        {detail.incomeBreakdown.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.categoryColor || `hsl(var(--income))`} />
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
                      {formatCurrency(detail.totalIncome)}
                    </span>
                  </div>
                </div>
                <div className="w-full space-y-2 max-h-[160px] overflow-y-auto pr-2">
                  {detail.incomeBreakdown.map((item, i) => (
                    <div key={i} className="flex items-center justify-between text-sm p-2 rounded hover:bg-muted/50">
                      <div className="flex items-center gap-3">
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.categoryColor || `hsl(var(--income))` }} />
                        <div>
                          <p className="font-medium text-foreground">{item.categoryName}</p>
                          <p className="text-xs text-muted-foreground">{item.transactionCount} transactions</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-medium text-foreground">{formatCurrency(item.amount)}</p>
                        <p className="text-xs text-muted-foreground">{formatPercent(item.percentage * 100)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle>Transactions</CardTitle>
          <CardDescription>All activity in {detail.monthLabel}</CardDescription>
        </CardHeader>
        <CardContent>
          {detail.transactions.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground">
              No transactions for this month.
            </div>
          ) : (
            <div className="space-y-3">
              {detail.transactions.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between p-3 rounded-lg hover:bg-muted/50 transition-colors border border-transparent hover:border-border">
                  <div className="flex items-center gap-4">
                    <div className={`h-10 w-10 shrink-0 rounded-full flex items-center justify-center ${tx.type === 'income' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'}`}>
                      {tx.type === 'income' ? <ArrowDownRight className="h-5 w-5" /> : <ArrowUpRight className="h-5 w-5" />}
                    </div>
                    <div>
                      <p className="font-medium text-foreground">{tx.description}</p>
                      <div className="flex items-center text-xs text-muted-foreground mt-0.5 gap-2">
                        <span>{formatDate(tx.date)}</span>
                        {tx.categoryName && (
                          <>
                            <span>•</span>
                            <span className="flex items-center">
                              <div className="w-2 h-2 shrink-0 rounded-full mr-1.5" style={{ backgroundColor: tx.categoryColor || '#ccc' }} />
                              {tx.categoryName}
                            </span>
                          </>
                        )}
                        {tx.isRecurring && (
                          <>
                            <span>•</span>
                            <span className="bg-primary/10 text-primary px-1.5 py-0.5 rounded text-[10px] font-medium">
                              {tx.recurringInterval}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className={`font-semibold shrink-0 pl-4 ${tx.type === 'income' ? 'text-green-600 dark:text-green-400' : 'text-foreground'}`}>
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
