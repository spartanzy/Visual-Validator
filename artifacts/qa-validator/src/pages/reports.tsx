import { useState } from "react";
import { useListValidationRuns, useListValidationResults, useDeleteValidationRun, getListValidationRunsQueryKey, getListValidationResultsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { EmptyState } from "@/components/empty-state";
import { BarChart3, CheckCircle2, XCircle, AlertTriangle, Clock, Loader2, ChevronRight, Download, Trash2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

function StatusBadge({ status }: { status: string }) {
  if (status === "pass") return <Badge className="bg-green-600 text-xs">Pass</Badge>;
  if (status === "fail") return <Badge variant="destructive" className="text-xs">Fail</Badge>;
  return <Badge variant="secondary" className="text-xs flex items-center gap-1"><AlertTriangle className="w-3 h-3" />Warning</Badge>;
}

function RunStatusIcon({ status }: { status: string }) {
  if (status === "completed") return <CheckCircle2 className="w-5 h-5 text-green-600" />;
  if (status === "failed") return <XCircle className="w-5 h-5 text-destructive" />;
  if (status === "running") return <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />;
  return <Clock className="w-5 h-5 text-muted-foreground" />;
}

function CheckTypeBadge({ type }: { type: string }) {
  const colors: Record<string, string> = {
    visual: "bg-purple-100 text-purple-800",
    functional: "bg-blue-100 text-blue-800",
    accessibility: "bg-orange-100 text-orange-800",
    console: "bg-red-100 text-red-800",
    api: "bg-teal-100 text-teal-800",
  };
  return <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${colors[type] ?? "bg-muted text-muted-foreground"}`}>{type}</span>;
}

function ResultsPanel({ runId }: { runId: number }) {
  const { data: results, isLoading } = useListValidationResults(runId, { query: { queryKey: getListValidationResultsQueryKey(runId) } });

  if (isLoading) return <Skeleton className="h-32 w-full" />;
  if (!results?.length) return <p className="text-sm text-muted-foreground p-4">No results recorded.</p>;

  const grouped = results.reduce((acc, r) => {
    const key = String(r.pageMappingId ?? r.journeyId ?? "unknown");
    if (!acc[key]) acc[key] = [];
    acc[key].push(r);
    return acc;
  }, {} as Record<string, typeof results>);

  return (
    <div className="space-y-4 p-4">
      {Object.entries(grouped).map(([key, groupResults]) => (
        <div key={key} className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            {groupResults[0].pageMappingId ? `Page #${groupResults[0].pageMappingId}` : `Journey #${groupResults[0].journeyId}`}
          </p>
          <div className="space-y-2">
            {groupResults.map(r => (
              <div key={r.id} className="flex items-start gap-3 p-3 rounded-md border bg-card" data-testid={`result-${r.id}`}>
                <CheckTypeBadge type={r.checkType} />
                <div className="flex-1 min-w-0">
                  {r.suggestedDefectTitle && (
                    <p className="text-sm font-medium text-destructive">{r.suggestedDefectTitle}</p>
                  )}
                  {r.suggestedDefectDescription && (
                    <p className="text-xs text-muted-foreground mt-0.5 font-mono">{r.suggestedDefectDescription}</p>
                  )}
                  {!r.suggestedDefectTitle && <p className="text-xs text-muted-foreground">No issues detected</p>}
                </div>
                <StatusBadge status={r.status} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function Reports() {
  const { data: runs, isLoading } = useListValidationRuns();
  const [selectedRunId, setSelectedRunId] = useState<number | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const deleteRun = useDeleteValidationRun();

  const handleDelete = (id: number) => {
    if (confirm("Delete this validation run and all its results?")) {
      deleteRun.mutate({ id }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListValidationRunsQueryKey() });
          if (selectedRunId === id) setSelectedRunId(null);
          toast({ title: "Run deleted" });
        },
      });
    }
  };

  const handleExportCSV = (runId: number) => {
    toast({ title: "Export started", description: `Run #${runId} CSV export — feature available with Playwright integration.` });
  };

  if (isLoading) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Reports</h1>
        <p className="text-muted-foreground mt-2">View results, defect suggestions, and export reports for validation runs.</p>
      </div>

      {!runs?.length ? (
        <EmptyState
          icon={<BarChart3 className="w-6 h-6" />}
          title="No validation runs yet"
          description="Go to Run Validation to trigger your first validation run."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-2">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">All Runs</h2>
            {runs.map(run => {
              const summary = run.summaryJson ? JSON.parse(run.summaryJson) as { total?: number; pass?: number; fail?: number; warning?: number } : null;
              return (
                <Card
                  key={run.id}
                  className={`cursor-pointer transition-colors hover:bg-muted/50 ${selectedRunId === run.id ? "ring-2 ring-primary" : ""}`}
                  onClick={() => setSelectedRunId(run.id)}
                  data-testid={`card-run-${run.id}`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <RunStatusIcon status={run.status} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{run.runName}</p>
                        <p className="text-xs text-muted-foreground">{format(new Date(run.startedAt), "PP")}</p>
                        {summary && (
                          <div className="flex gap-3 mt-1.5 text-xs">
                            <span className="text-green-600 font-semibold">{summary.pass ?? 0}P</span>
                            <span className="text-destructive font-semibold">{summary.fail ?? 0}F</span>
                            <span className="text-orange-500 font-semibold">{summary.warning ?? 0}W</span>
                          </div>
                        )}
                      </div>
                      <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div className="lg:col-span-2">
            {!selectedRunId ? (
              <div className="flex items-center justify-center h-64 border rounded-lg border-dashed">
                <p className="text-sm text-muted-foreground">Select a run to view results</p>
              </div>
            ) : (() => {
              const run = runs.find(r => r.id === selectedRunId)!;
              const summary = run.summaryJson ? JSON.parse(run.summaryJson) as { total?: number; pass?: number; fail?: number; warning?: number; passRate?: number } : null;
              return (
                <Card>
                  <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <CardTitle className="text-base">{run.runName}</CardTitle>
                        <CardDescription>
                          Started {format(new Date(run.startedAt), "PPp")}
                          {run.completedAt && <> · Completed {format(new Date(run.completedAt), "PPp")}</>}
                        </CardDescription>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => handleExportCSV(run.id)} data-testid={`button-export-${run.id}`}>
                          <Download className="w-3 h-3 mr-1" />
                          Export
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => handleDelete(run.id)} className="text-destructive" data-testid={`button-delete-run-${run.id}`}>
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                    {summary && (
                      <div className="flex gap-4 pt-2">
                        <div className="text-center">
                          <p className="text-2xl font-bold text-green-600">{summary.pass ?? 0}</p>
                          <p className="text-xs text-muted-foreground">Pass</p>
                        </div>
                        <Separator orientation="vertical" className="h-12" />
                        <div className="text-center">
                          <p className="text-2xl font-bold text-destructive">{summary.fail ?? 0}</p>
                          <p className="text-xs text-muted-foreground">Fail</p>
                        </div>
                        <Separator orientation="vertical" className="h-12" />
                        <div className="text-center">
                          <p className="text-2xl font-bold text-orange-500">{summary.warning ?? 0}</p>
                          <p className="text-xs text-muted-foreground">Warning</p>
                        </div>
                        <Separator orientation="vertical" className="h-12" />
                        <div className="text-center">
                          <p className="text-2xl font-bold">{summary.passRate ?? Math.round(((summary.pass ?? 0) / Math.max(summary.total ?? 1, 1)) * 100)}%</p>
                          <p className="text-xs text-muted-foreground">Pass Rate</p>
                        </div>
                      </div>
                    )}
                  </CardHeader>
                  <Separator />
                  <ResultsPanel runId={selectedRunId} />
                </Card>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
