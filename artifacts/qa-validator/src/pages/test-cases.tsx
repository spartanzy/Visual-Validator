import { useState } from "react";
import { useListGeneratedTestCases, useCreateGeneratedTestCase, useDeleteGeneratedTestCase, getListGeneratedTestCasesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/empty-state";
import { ListChecks, Plus, Trash2, Copy, Download } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

const caseSchema = z.object({
  title: z.string().min(1, "Title is required"),
  type: z.enum(["manual", "gherkin", "playwright"]),
  priority: z.enum(["low", "medium", "high", "critical"]),
  preconditions: z.string().optional(),
  steps: z.string().optional(),
  expectedResult: z.string().optional(),
});

type CaseForm = z.infer<typeof caseSchema>;

function PriorityBadge({ priority }: { priority: string }) {
  const map: Record<string, string> = {
    critical: "bg-red-600 text-white",
    high: "bg-orange-500 text-white",
    medium: "bg-yellow-500 text-white",
    low: "bg-slate-200 text-slate-700",
  };
  return <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${map[priority] ?? ""}`}>{priority}</span>;
}

function TypeBadge({ type }: { type: string }) {
  const map: Record<string, string> = {
    playwright: "bg-blue-100 text-blue-800",
    gherkin: "bg-green-100 text-green-800",
    manual: "bg-purple-100 text-purple-800",
  };
  return <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${map[type] ?? ""}`}>{type}</span>;
}

export function TestCases() {
  const { data: cases, isLoading } = useListGeneratedTestCases();
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("all");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createCase = useCreateGeneratedTestCase();
  const deleteCase = useDeleteGeneratedTestCase();

  const form = useForm<CaseForm>({
    resolver: zodResolver(caseSchema),
    defaultValues: { title: "", type: "manual", priority: "medium", preconditions: "", steps: "", expectedResult: "" },
  });

  const onSubmit = (data: CaseForm) => {
    createCase.mutate({ data }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListGeneratedTestCasesQueryKey() });
        setIsOpen(false);
        toast({ title: "Test case created" });
      },
    });
  };

  const handleDelete = (id: number) => {
    if (confirm("Delete this test case?")) {
      deleteCase.mutate({ id }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListGeneratedTestCasesQueryKey() });
          toast({ title: "Test case deleted" });
        },
      });
    }
  };

  const handleCopy = (tc: NonNullable<typeof cases>[0]) => {
    const text = `# ${tc.title}\n\n**Priority:** ${tc.priority}\n**Type:** ${tc.type}\n\n**Preconditions:**\n${tc.preconditions ?? "N/A"}\n\n**Steps:**\n${tc.steps ?? "N/A"}\n\n**Expected Result:**\n${tc.expectedResult ?? "N/A"}`;
    navigator.clipboard.writeText(text);
    toast({ title: "Copied to clipboard" });
  };

  const handleExport = () => {
    if (!cases?.length) return;
    const csv = [
      ["ID", "Title", "Type", "Priority", "Preconditions", "Steps", "Expected Result", "Created"].join(","),
      ...cases.map(tc => [
        tc.id,
        `"${tc.title.replace(/"/g, '""')}"`,
        tc.type,
        tc.priority,
        `"${(tc.preconditions ?? "").replace(/"/g, '""')}"`,
        `"${(tc.steps ?? "").replace(/"/g, '""').replace(/\n/g, " | ")}"`,
        `"${(tc.expectedResult ?? "").replace(/"/g, '""')}"`,
        tc.createdAt,
      ].join(","))
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "test-cases.csv"; a.click();
    URL.revokeObjectURL(url);
    toast({ title: "Exported test-cases.csv" });
  };

  const filtered = cases?.filter(tc => {
    if (activeTab === "all") return true;
    return tc.type === activeTab;
  }) ?? [];

  if (isLoading) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Generated Test Cases</h1>
          <p className="text-muted-foreground mt-2">Manual, Gherkin, and Playwright test cases generated from validation runs.</p>
        </div>
        <div className="flex gap-2">
          {cases && cases.length > 0 && (
            <Button variant="outline" onClick={handleExport} data-testid="button-export-cases">
              <Download className="w-4 h-4 mr-2" />
              Export CSV
            </Button>
          )}
          <Button onClick={() => { form.reset(); setIsOpen(true); }} data-testid="button-add-test-case">
            <Plus className="w-4 h-4 mr-2" />
            New Test Case
          </Button>
        </div>
      </div>

      {!cases?.length ? (
        <EmptyState
          icon={<ListChecks className="w-6 h-6" />}
          title="No test cases yet"
          description="Run a validation to auto-generate test cases, or create them manually from your page mappings and journeys."
          actionLabel="Create Manually"
          onAction={() => setIsOpen(true)}
        />
      ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <div className="flex items-center justify-between">
            <TabsList>
              <TabsTrigger value="all" data-testid="tab-all">All ({cases.length})</TabsTrigger>
              <TabsTrigger value="manual" data-testid="tab-manual">Manual</TabsTrigger>
              <TabsTrigger value="gherkin" data-testid="tab-gherkin">Gherkin</TabsTrigger>
              <TabsTrigger value="playwright" data-testid="tab-playwright">Playwright</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value={activeTab} className="mt-4">
            <div className="space-y-3">
              {filtered.map(tc => (
                <Card key={tc.id} data-testid={`card-test-case-${tc.id}`}>
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <TypeBadge type={tc.type} />
                          <PriorityBadge priority={tc.priority} />
                          <span className="text-xs text-muted-foreground">{format(new Date(tc.createdAt), "PP")}</span>
                        </div>
                        <p className="text-sm font-medium">{tc.title}</p>
                      </div>
                      <div className="flex gap-1 shrink-0">
                        <Button variant="ghost" size="icon" onClick={() => handleCopy(tc)} data-testid={`button-copy-${tc.id}`}>
                          <Copy className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => handleDelete(tc.id)} className="text-destructive" data-testid={`button-delete-case-${tc.id}`}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  {(tc.preconditions || tc.steps || tc.expectedResult) && (
                    <CardContent className="pt-0">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                        {tc.preconditions && (
                          <div>
                            <p className="font-medium text-muted-foreground uppercase tracking-wide mb-1">Preconditions</p>
                            <p className="whitespace-pre-wrap">{tc.preconditions}</p>
                          </div>
                        )}
                        {tc.steps && (
                          <div>
                            <p className="font-medium text-muted-foreground uppercase tracking-wide mb-1">Steps</p>
                            <p className="whitespace-pre-wrap">{tc.steps}</p>
                          </div>
                        )}
                        {tc.expectedResult && (
                          <div>
                            <p className="font-medium text-muted-foreground uppercase tracking-wide mb-1">Expected Result</p>
                            <p className="whitespace-pre-wrap">{tc.expectedResult}</p>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  )}
                </Card>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      )}

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>New Test Case</DialogTitle>
            <DialogDescription>Create a manual, Gherkin scenario, or Playwright test case.</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField control={form.control} name="title" render={({ field }) => (
                <FormItem>
                  <FormLabel>Title</FormLabel>
                  <FormControl><Input placeholder="Verify login with valid credentials..." {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="type" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Type</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="manual">Manual</SelectItem>
                        <SelectItem value="gherkin">Gherkin</SelectItem>
                        <SelectItem value="playwright">Playwright</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="priority" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Priority</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="critical">Critical</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="low">Low</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <FormField control={form.control} name="preconditions" render={({ field }) => (
                <FormItem>
                  <FormLabel>Preconditions <span className="text-muted-foreground text-xs">(optional)</span></FormLabel>
                  <FormControl><Textarea placeholder="User exists in system&#10;User is on login page" {...field} rows={2} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="steps" render={({ field }) => (
                <FormItem>
                  <FormLabel>Steps</FormLabel>
                  <FormControl><Textarea placeholder="1. Navigate to /login&#10;2. Enter valid email&#10;3. Click Sign In" {...field} rows={4} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="expectedResult" render={({ field }) => (
                <FormItem>
                  <FormLabel>Expected Result</FormLabel>
                  <FormControl><Textarea placeholder="User is redirected to dashboard" {...field} rows={2} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <div className="flex justify-end pt-2">
                <Button type="submit" disabled={createCase.isPending} data-testid="button-submit-test-case">
                  Save Test Case
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
