import { useState, useEffect } from "react";
import { useLocation, useParams } from "wouter";
import { 
  useListCategories, 
  getListCategoriesQueryKey,
  useGetTransaction,
  getGetTransactionQueryKey,
  useUpdateTransaction
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { ArrowLeft } from "lucide-react";
import { getGetDashboardSummaryQueryKey, getGetMonthlyTrendQueryKey, getGetCategoryBreakdownQueryKey, getGetRecentTransactionsQueryKey, getListTransactionsQueryKey } from "@workspace/api-client-react";

const transactionSchema = z.object({
  type: z.enum(["income", "expense"]),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  description: z.string().min(2, "Description must be at least 2 characters"),
  date: z.string(),
  categoryId: z.string().optional(),
  isRecurring: z.boolean().default(false),
  recurringInterval: z.enum(["daily", "weekly", "monthly", "yearly"]).optional(),
  notes: z.string().optional(),
});

export default function EditTransaction() {
  const [, setLocation] = useLocation();
  const params = useParams();
  const id = Number(params.id);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: categories } = useListCategories({ query: { queryKey: getListCategoriesQueryKey() } });
  
  const { data: transaction, isLoading: isLoadingTransaction } = useGetTransaction(id, { 
    query: { queryKey: getGetTransactionQueryKey(id), enabled: !isNaN(id) } 
  });

  const updateMutation = useUpdateTransaction({
    mutation: {
      onSuccess: () => {
        toast({ title: "Transaction updated successfully" });
        queryClient.invalidateQueries({ queryKey: getListTransactionsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetTransactionQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetMonthlyTrendQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetCategoryBreakdownQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetRecentTransactionsQueryKey() });
        setLocation("/transactions");
      },
      onError: () => {
        toast({ title: "Failed to update transaction", variant: "destructive" });
      }
    }
  });

  const form = useForm<z.infer<typeof transactionSchema>>({
    resolver: zodResolver(transactionSchema),
    defaultValues: {
      type: "expense",
      amount: undefined as any,
      description: "",
      date: new Date().toISOString().split('T')[0],
      categoryId: undefined,
      isRecurring: false,
      recurringInterval: "monthly",
      notes: "",
    },
  });

  useEffect(() => {
    if (transaction) {
      form.reset({
        type: transaction.type,
        amount: transaction.amount,
        description: transaction.description,
        date: transaction.date.split('T')[0],
        categoryId: transaction.categoryId ? String(transaction.categoryId) : undefined,
        isRecurring: transaction.isRecurring,
        recurringInterval: transaction.recurringInterval || "monthly",
        notes: transaction.notes || "",
      });
    }
  }, [transaction, form]);

  const isRecurring = form.watch("isRecurring");
  const selectedType = form.watch("type");

  const filteredCategories = categories?.filter(
    cat => cat.type === selectedType || cat.type === "both"
  ) || [];

  function onSubmit(values: z.infer<typeof transactionSchema>) {
    updateMutation.mutate({
      id,
      data: {
        ...values,
        categoryId: values.categoryId ? Number(values.categoryId) : undefined,
        recurringInterval: values.isRecurring ? values.recurringInterval : undefined,
      }
    });
  }

  if (isLoadingTransaction) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <Skeleton className="h-10 w-[200px]" />
        <Card>
          <CardContent className="p-6 space-y-6">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-32 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-12">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => setLocation(-1)}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Edit Transaction</h1>
          <p className="text-muted-foreground mt-1">Update the details of your transaction.</p>
        </div>
      </div>

      <Card className="shadow-sm">
        <CardContent className="p-6">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Type</FormLabel>
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          type="button"
                          variant={field.value === "expense" ? "default" : "outline"}
                          className={field.value === "expense" ? "bg-amber-600 hover:bg-amber-700 text-white" : ""}
                          onClick={() => {
                            field.onChange("expense");
                            form.setValue("categoryId", "");
                          }}
                        >
                          Expense
                        </Button>
                        <Button
                          type="button"
                          variant={field.value === "income" ? "default" : "outline"}
                          className={field.value === "income" ? "bg-green-600 hover:bg-green-700 text-white" : ""}
                          onClick={() => {
                            field.onChange("income");
                            form.setValue("categoryId", "");
                          }}
                        >
                          Income
                        </Button>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="amount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Amount</FormLabel>
                      <div className="relative">
                        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">$</div>
                        <FormControl>
                          <Input type="number" step="0.01" placeholder="0.00" className="pl-7 font-medium text-lg" {...field} />
                        </FormControl>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Input placeholder="What was this for?" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Date</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="categoryId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Category</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a category" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {filteredCategories.length === 0 ? (
                            <div className="p-2 text-sm text-muted-foreground text-center">No categories found</div>
                          ) : (
                            filteredCategories.map((cat) => (
                              <SelectItem key={cat.id} value={cat.id.toString()}>
                                <div className="flex items-center">
                                  <div className="w-2.5 h-2.5 rounded-full mr-2" style={{ backgroundColor: cat.color }} />
                                  {cat.name}
                                </div>
                              </SelectItem>
                            ))
                          )}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="border border-border rounded-lg p-4 bg-muted/20">
                <FormField
                  control={form.control}
                  name="isRecurring"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg">
                      <div className="space-y-0.5">
                        <FormLabel className="text-base">Recurring Transaction</FormLabel>
                        <p className="text-sm text-muted-foreground">Does this repeat regularly?</p>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                {isRecurring && (
                  <div className="mt-4 pt-4 border-t border-border animate-in fade-in zoom-in-95 duration-200">
                    <FormField
                      control={form.control}
                      name="recurringInterval"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Repeat Interval</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select interval" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="daily">Daily</SelectItem>
                              <SelectItem value="weekly">Weekly</SelectItem>
                              <SelectItem value="monthly">Monthly</SelectItem>
                              <SelectItem value="yearly">Yearly</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                )}
              </div>

              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes (Optional)</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Add any extra details here..." 
                        className="resize-none h-24"
                        {...field} 
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="pt-4 flex justify-end gap-4">
                <Button type="button" variant="outline" onClick={() => setLocation(-1)}>
                  Cancel
                </Button>
                <Button type="submit" className="min-w-[120px]" disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}