import { useState } from "react";
import { useListJourneys, useCreateJourney, useUpdateJourney, useDeleteJourney, getListJourneysQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { EmptyState } from "@/components/empty-state";
import { Route, Plus, Pencil, Trash2, AlertTriangle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";

const journeySchema = z.object({
  name: z.string().min(1, "Name is required"),
  moduleName: z.string().min(1, "Module is required"),
  description: z.string().optional(),
  stepsJson: z.string().optional(),
  expectedResultsJson: z.string().optional(),
  isDestructive: z.boolean().default(false),
});

type JourneyForm = z.infer<typeof journeySchema>;

export function Journeys() {
  const { data: journeys, isLoading } = useListJourneys();
  const [isOpen, setIsOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createJourney = useCreateJourney();
  const updateJourney = useUpdateJourney();
  const deleteJourney = useDeleteJourney();

  const form = useForm<JourneyForm>({
    resolver: zodResolver(journeySchema),
    defaultValues: { name: "", moduleName: "", description: "", stepsJson: "", expectedResultsJson: "", isDestructive: false },
  });

  const parseSteps = (raw: string | null | undefined): string[] => {
    if (!raw) return [];
    try { return JSON.parse(raw) as string[]; } catch { return raw.split("\n").filter(Boolean); }
  };

  const onSubmit = (data: JourneyForm) => {
    let stepsJson: string | undefined;
    let expectedResultsJson: string | undefined;

    if (data.stepsJson) {
      const steps = data.stepsJson.split("\n").filter(Boolean);
      stepsJson = JSON.stringify(steps);
    }
    if (data.expectedResultsJson) {
      const expected = data.expectedResultsJson.split("\n").filter(Boolean);
      expectedResultsJson = JSON.stringify(expected);
    }

    const payload = {
      name: data.name,
      moduleName: data.moduleName,
      description: data.description ?? "",
      stepsJson,
      expectedResultsJson,
      isDestructive: data.isDestructive ? 1 : 0,
    };

    if (editingId) {
      updateJourney.mutate({ id: editingId, data: payload }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListJourneysQueryKey() });
          setIsOpen(false);
          toast({ title: "Journey updated" });
        },
      });
    } else {
      createJourney.mutate({ data: payload }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListJourneysQueryKey() });
          setIsOpen(false);
          toast({ title: "Journey created" });
        },
      });
    }
  };

  const handleOpenNew = () => {
    setEditingId(null);
    form.reset({ name: "", moduleName: "", description: "", stepsJson: "", expectedResultsJson: "", isDestructive: false });
    setIsOpen(true);
  };

  const handleDelete = (id: number) => {
    if (confirm("Delete this journey?")) {
      deleteJourney.mutate({ id }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListJourneysQueryKey() });
          toast({ title: "Journey deleted" });
        },
      });
    }
  };

  if (isLoading) return <Skeleton className="h-64 w-full" />;

  const destructiveJourneys = journeys?.filter(j => j.isDestructive === 1) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Test Journeys</h1>
          <p className="text-muted-foreground mt-2">Define multi-step user flows to validate across environments.</p>
        </div>
        <Button onClick={handleOpenNew} data-testid="button-add-journey">
          <Plus className="w-4 h-4 mr-2" />
          Add Journey
        </Button>
      </div>

      {destructiveJourneys.length > 0 && (
        <Alert variant="destructive">
          <AlertTriangle className="w-4 h-4" />
          <AlertDescription>
            {destructiveJourneys.length} destructive journey{destructiveJourneys.length > 1 ? "s" : ""} configured ({destructiveJourneys.map(j => j.name).join(", ")}). These are disabled by default in validation runs and must be explicitly enabled.
          </AlertDescription>
        </Alert>
      )}

      {!journeys?.length ? (
        <EmptyState
          icon={<Route className="w-6 h-6" />}
          title="No journeys defined"
          description="Create test journeys to define multi-step user flows — login, checkout, profile update, etc."
          actionLabel="Add Journey"
          onAction={handleOpenNew}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {journeys.map((j) => {
            const steps = parseSteps(j.stepsJson);
            const expected = parseSteps(j.expectedResultsJson);
            return (
              <Card key={j.id} data-testid={`card-journey-${j.id}`}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <CardTitle className="text-sm">{j.name}</CardTitle>
                        {j.isDestructive === 1 && (
                          <Badge variant="destructive" className="text-xs flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            Destructive
                          </Badge>
                        )}
                      </div>
                      <CardDescription className="text-xs mt-0.5">{j.moduleName}</CardDescription>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <Button variant="ghost" size="icon" onClick={() => {
                        setEditingId(j.id);
                        form.reset({
                          name: j.name,
                          moduleName: j.moduleName,
                          description: j.description,
                          stepsJson: steps.join("\n"),
                          expectedResultsJson: expected.join("\n"),
                          isDestructive: j.isDestructive === 1,
                        });
                        setIsOpen(true);
                      }}>
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(j.id)} className="text-destructive">
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                  {j.description && <p className="text-xs text-muted-foreground mt-1">{j.description}</p>}
                </CardHeader>
                {steps.length > 0 && (
                  <CardContent className="pt-0">
                    <p className="text-xs font-medium text-muted-foreground mb-2">Steps ({steps.length})</p>
                    <ol className="space-y-1">
                      {steps.slice(0, 4).map((step, i) => (
                        <li key={i} className="text-xs flex gap-2">
                          <span className="text-muted-foreground font-mono w-4 shrink-0">{i + 1}.</span>
                          <span>{step}</span>
                        </li>
                      ))}
                      {steps.length > 4 && (
                        <li className="text-xs text-muted-foreground">+{steps.length - 4} more steps</li>
                      )}
                    </ol>
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Journey" : "New Journey"}</DialogTitle>
            <DialogDescription>Define a multi-step user flow to validate across environments.</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="name" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Journey Name</FormLabel>
                    <FormControl><Input placeholder="Login Flow" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="moduleName" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Module</FormLabel>
                    <FormControl><Input placeholder="Auth" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <FormField control={form.control} name="description" render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl><Input placeholder="Brief description of this journey..." {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="stepsJson" render={({ field }) => (
                <FormItem>
                  <FormLabel>Steps <span className="text-muted-foreground text-xs">(one per line)</span></FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder={"Navigate to /login\nEnter valid email\nEnter valid password\nClick Sign In"}
                      {...field}
                      rows={4}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="expectedResultsJson" render={({ field }) => (
                <FormItem>
                  <FormLabel>Expected Results <span className="text-muted-foreground text-xs">(one per line)</span></FormLabel>
                  <FormControl>
                    <Textarea placeholder={"User is redirected to dashboard\nAuth token is set"} {...field} rows={3} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="isDestructive" render={({ field }) => (
                <FormItem className="flex items-center gap-3 space-y-0 border rounded-md p-3">
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} data-testid="switch-destructive" />
                  </FormControl>
                  <div>
                    <FormLabel className="text-sm">Mark as Destructive</FormLabel>
                    <p className="text-xs text-muted-foreground">Disabled by default in validation runs. Requires explicit opt-in.</p>
                  </div>
                </FormItem>
              )} />
              <div className="flex justify-end pt-2">
                <Button type="submit" disabled={createJourney.isPending || updateJourney.isPending} data-testid="button-submit-journey">
                  Save Journey
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
