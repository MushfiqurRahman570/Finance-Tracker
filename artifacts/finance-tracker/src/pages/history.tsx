import { Link } from "wouter";
import { 
  useGetMonthlyHistory, 
  getGetMonthlyHistoryQueryKey 
} from "@workspace/api-client-react";
import { formatCurrency, formatPercent } from "@/lib/format";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CalendarDays, ArrowDownRight, ArrowUpRight, ArrowRight, Wallet } from "lucide-react";

export default function History() {
  const { data: history, isLoading } = useGetMonthlyHistory({ 
    query: { queryKey: getGetMonthlyHistoryQueryKey() } 
  });

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Monthly History</h1>
        <p className="text-muted-foreground mt-1">Review your financial performance across past months.</p>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {isLoading || !history ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-32 w-full rounded-xl" />
            ))}
          </div>
        ) : history.length === 0 ? (
          <div className="py-16 text-center border border-border rounded-xl bg-card shadow-sm">
            <CalendarDays className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
            <h3 className="text-lg font-medium text-foreground">No history available</h3>
            <p className="text-muted-foreground text-sm mt-1">Months will appear here as you add transactions over time.</p>
          </div>
        ) : (
          history.map((month) => (
            <Link key={month.monthKey} href={`/history/${month.monthKey}`} className="block">
              <Card className="hover:border-primary/50 transition-colors cursor-pointer shadow-sm group">
                <CardContent className="p-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="flex items-start md:items-center gap-4 md:w-1/4">
                      <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                        <CalendarDays className="h-6 w-6 text-primary" />
                      </div>
                      <div>
                        <h2 className="text-xl font-bold text-foreground group-hover:text-primary transition-colors">{month.monthLabel}</h2>
                        <p className="text-sm text-muted-foreground mt-1">{month.transactionCount} transactions</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-3 gap-6 md:gap-8 flex-1">
                      <div>
                        <p className="text-sm font-medium text-muted-foreground mb-1 flex items-center">
                          <ArrowDownRight className="h-3.5 w-3.5 text-green-500 mr-1" />
                          Income
                        </p>
                        <p className="text-lg font-bold text-foreground">{formatCurrency(month.totalIncome)}</p>
                        <p className={`text-xs font-medium mt-1 ${month.incomeChange >= 0 ? "text-green-600" : "text-red-500"}`}>
                          {month.incomeChange > 0 ? "+" : ""}{formatPercent(month.incomeChange)}
                        </p>
                      </div>

                      <div>
                        <p className="text-sm font-medium text-muted-foreground mb-1 flex items-center">
                          <ArrowUpRight className="h-3.5 w-3.5 text-amber-500 mr-1" />
                          Expenses
                        </p>
                        <p className="text-lg font-bold text-foreground">{formatCurrency(month.totalExpenses)}</p>
                        <p className={`text-xs font-medium mt-1 ${month.expenseChange >= 0 ? "text-red-500" : "text-green-600"}`}>
                          {month.expenseChange > 0 ? "+" : ""}{formatPercent(month.expenseChange)}
                        </p>
                      </div>

                      <div className="col-span-2 md:col-span-1">
                        <p className="text-sm font-medium text-muted-foreground mb-1 flex items-center">
                          <Wallet className="h-3.5 w-3.5 text-blue-500 mr-1" />
                          Net Balance
                        </p>
                        <p className="text-lg font-bold text-foreground">{formatCurrency(month.netBalance)}</p>
                      </div>
                    </div>

                    <div className="hidden md:flex items-center justify-end shrink-0 pl-4 w-12">
                      <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                        <ArrowRight className="h-4 w-4" />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
