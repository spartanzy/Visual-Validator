import { useState } from "react";
import { useListPageMappings, useListJourneys, useListValidationRuns, useCreateValidationRun, getListValidationRunsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { PlayCircle, ShieldAlert, AlertTriangle, Clock, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { Link } from "wouter";

const runSchema = z.object({
  runName: z.string().min(1, "Run name is required"),
});

type RunForm = z.infer<typeof runSchema>;

function StatusIcon({ status }: { status: string }) {
  if (status === "completed") return <CheckCircle2 className="w-4 h-4 text-green-600" />;
  if (status === "failed") return <XCircle className="w-4 h-4 text-destructive" />;
  if (status === "running") return <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />;
  return <Clock className="w-4 h-4 text-muted-foreground" />;
}

export function RunValidation() {
  const { data: pageMappings, isLoading: loadingPM } = useListPageMappings();
  const { data: journeys, isLoading: loadingJ } = useListJourneys();
  const { data: runs, isLoading: loadingRuns } = useListValidationRuns();
  const [selectedPMs, setSelectedPMs] = useState<number[]>([]);
  const [selectedJourneys, setSelectedJourneys] = useState<number[]>([]);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createRun = useCreateValidationRun();

  const form = useForm<RunForm>({
    resolver: zodResolver(runSchema),
    defaultValues: { runName: `Run ${new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}` },
  });

  const togglePM = (id: number) => setSelectedPMs(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  const toggleJourney = (id: number) => setSelectedJourneys(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);

  const hasDestructiveSelected = journeys?.some(j => selectedJourneys.includes(j.id) && j.isDestructive === 1);

  const onSubmit = (data: RunForm) => {
    const payload = {
      runName: data.runName,
      pageMappingIds: selectedPMs.length > 0 ? selectedPMs.join(",") : null,
      journeyIds: selectedJourneys.length > 0 ? selectedJourneys.join(",") : null,
    };
    createRun.mutate({ data: payload }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListValidationRunsQueryKey() });
        toast({ title: "Validation run started", description: "Results will appear in Reports when complete." });
        form.reset({ runName: `Run ${new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}` });
      },
    });
  };

  const isLoading = loadingPM || loadingJ;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Run Validation</h1>
        <p className="text-muted-foreground mt-2">Configure and trigger a validation run across your mapped pages and journeys.</p>
      </div>

      <Alert>
        <ShieldAlert className="w-4 h-4" />
        <AlertDescription>
          <strong>Safety:</strong> All test flows are read-only by default. Destructive journeys are excluded unless explicitly selected. Production URLs are blocked.
        </AlertDescription>
      </Alert>

      {hasDestructiveSelected && (
        <Alert variant="destructive">
          <AlertTriangle className="w-4 h-4" />
          <AlertDescription>
            <strong>Warning:</strong> You have selected one or more destructive journeys. These can create, modify, or delete data. Ensure this is intentional before proceeding.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Run Configuration</CardTitle>
                </CardHeader>
                <CardContent>
                  <FormField control={form.control} name="runName" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Run Name</FormLabel>
                      <FormControl>
                        <Input placeholder="Sprint 44 Validation" {...field} data-testid="input-run-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </CardContent>
              </Card>

              {isLoading ? <Skeleton className="h-48 w-full" /> : (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Pages to Test</CardTitle>
                    <CardDescription>Leave all unchecked to include all mapped pages.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {!pageMappings?.length ? (
                      <p className="text-sm text-muted-foreground">No page mappings defined. <Link href="/page-mappings" className="underline text-primary">Add page mappings</Link> first.</p>
                    ) : (
                      <div className="space-y-2">
                        {pageMappings.map(pm => (
                          <label key={pm.id} className="flex items-center gap-3 cursor-pointer hover:bg-muted/50 rounded-md p-2 -mx-2 transition-colors" data-testid={`label-pm-${pm.id}`}>
                            <Checkbox
                              checked={selectedPMs.includes(pm.id)}
                              onCheckedChange={() => togglePM(pm.id)}
                              data-testid={`checkbox-pm-${pm.id}`}
                            />
                            <div className="flex-1 min-w-0">
                              <span className="text-sm font-medium">{pm.pageName}</span>
                              <span className="text-xs text-muted-foreground ml-2">{pm.moduleName}</span>
                            </div>
                            <span className="text-xs font-mono text-muted-foreground">{pm.qaPath}</span>
                            {!pm.designScreenshotPath && (
                              <Badge variant="secondary" className="text-xs">No baseline</Badge>
                            )}
                          </label>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {isLoading ? null : (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Journeys to Include</CardTitle>
                    <CardDescription>Leave all unchecked to skip journeys. Destructive flows are opt-in.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {!journeys?.length ? (
                      <p className="text-sm text-muted-foreground">No journeys defined. <Link href="/journeys" className="underline text-primary">Add journeys</Link> first.</p>
                    ) : (
                      <div className="space-y-2">
                        {journeys.map(j => (
                          <label key={j.id} className="flex items-center gap-3 cursor-pointer hover:bg-muted/50 rounded-md p-2 -mx-2 transition-colors" data-testid={`label-journey-${j.id}`}>
                            <Checkbox
                              checked={selectedJourneys.includes(j.id)}
                              onCheckedChange={() => toggleJourney(j.id)}
                              data-testid={`checkbox-journey-${j.id}`}
                            />
                            <div className="flex-1 min-w-0">
                              <span className="text-sm font-medium">{j.name}</span>
                              <span className="text-xs text-muted-foreground ml-2">{j.moduleName}</span>
                            </div>
                            {j.isDestructive === 1 && (
                              <Badge variant="destructive" className="text-xs flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" />
                                Destructive
                              </Badge>
                            )}
                          </label>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={createRun.isPending}
                data-testid="button-start-run"
              >
                <PlayCircle className="w-4 h-4 mr-2" />
                {createRun.isPending ? "Starting..." : "Start Validation Run"}
              </Button>
            </form>
          </Form>
        </div>

        <div className="space-y-4">
          <h2 className="text-base font-semibold">Recent Runs</h2>
          {loadingRuns ? <Skeleton className="h-48 w-full" /> : !runs?.length ? (
            <p className="text-sm text-muted-foreground">No runs yet.</p>
          ) : (
            <div className="space-y-2">
              {runs.slice(0, 8).map(run => (
                <Link key={run.id} href="/reports">
                  <Card className="cursor-pointer hover:bg-muted/50 transition-colors" data-testid={`card-run-${run.id}`}>
                    <CardContent className="p-3">
                      <div className="flex items-center gap-2">
                        <StatusIcon status={run.status} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{run.runName}</p>
                          <p className="text-xs text-muted-foreground">{format(new Date(run.startedAt), "PP p")}</p>
                        </div>
                      </div>
                      {run.summaryJson && (() => {
                        const s = JSON.parse(run.summaryJson) as { total?: number; pass?: number; fail?: number };
                        return (
                          <div className="flex gap-3 mt-2 text-xs text-muted-foreground">
                            <span className="text-green-600 font-medium">{s.pass ?? 0} pass</span>
                            <span className="text-destructive font-medium">{s.fail ?? 0} fail</span>
                            <span>{s.total ?? 0} total</span>
                          </div>
                        );
                      })()}
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
          <Separator />
          <Link href="/reports">
            <Button variant="outline" size="sm" className="w-full">View All Reports</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
