import { useEffect } from "react";
import { useGetSettings, useUpdateSettings, getGetSettingsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Settings as SettingsIcon, Save } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";

const settingsSchema = z.object({
  diffThresholdPercent: z.coerce.number().min(0).max(100),
  screenshotViewport: z.string().min(1),
  timeoutMs: z.coerce.number().min(1000).max(120000),
  blockProductionUrls: z.boolean(),
  defaultReadOnly: z.boolean(),
});

type SettingsForm = z.infer<typeof settingsSchema>;

export function Settings() {
  const { data: settings, isLoading } = useGetSettings();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const updateSettings = useUpdateSettings();

  const form = useForm<SettingsForm>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      diffThresholdPercent: 5,
      screenshotViewport: "1280x720",
      timeoutMs: 30000,
      blockProductionUrls: true,
      defaultReadOnly: true,
    },
  });

  useEffect(() => {
    if (settings) {
      form.reset({
        diffThresholdPercent: settings.diffThresholdPercent ?? 5,
        screenshotViewport: settings.screenshotViewport ?? "1280x720",
        timeoutMs: settings.timeoutMs ?? 30000,
        blockProductionUrls: (settings.blockProductionUrls ?? 1) === 1,
        defaultReadOnly: (settings.defaultReadOnly ?? 1) === 1,
      });
    }
  }, [settings, form]);

  const onSubmit = (data: SettingsForm) => {
    updateSettings.mutate({
      data: {
        diffThresholdPercent: data.diffThresholdPercent,
        screenshotViewport: data.screenshotViewport,
        timeoutMs: data.timeoutMs,
        blockProductionUrls: data.blockProductionUrls ? 1 : 0,
        defaultReadOnly: data.defaultReadOnly ? 1 : 0,
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetSettingsQueryKey() });
        toast({ title: "Settings saved" });
      },
    });
  };

  if (isLoading) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground mt-2">Configure global defaults for validation runs.</p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <SettingsIcon className="w-4 h-4" />
                Visual Diff
              </CardTitle>
              <CardDescription>Controls how pixel differences are evaluated between QA screenshots and approved design baselines.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField control={form.control} name="diffThresholdPercent" render={({ field }) => (
                <FormItem>
                  <FormLabel>Diff Threshold (%)</FormLabel>
                  <FormDescription>Percentage of pixels that can differ before a visual check is marked as failed. Default: 5%.</FormDescription>
                  <FormControl>
                    <Input type="number" min={0} max={100} step={0.5} {...field} data-testid="input-diff-threshold" className="max-w-[160px]" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="screenshotViewport" render={({ field }) => (
                <FormItem>
                  <FormLabel>Default Screenshot Viewport</FormLabel>
                  <FormDescription>Default browser viewport for captures. Format: WIDTHxHEIGHT (e.g. 1280x720).</FormDescription>
                  <FormControl>
                    <Input placeholder="1280x720" {...field} data-testid="input-viewport" className="max-w-[200px]" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Automation</CardTitle>
              <CardDescription>Playwright runner configuration.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField control={form.control} name="timeoutMs" render={({ field }) => (
                <FormItem>
                  <FormLabel>Page Timeout (ms)</FormLabel>
                  <FormDescription>Maximum time to wait for a page to load before marking as failed. Range: 1000–120000ms.</FormDescription>
                  <FormControl>
                    <Input type="number" min={1000} max={120000} step={1000} {...field} data-testid="input-timeout" className="max-w-[200px]" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Safety</CardTitle>
              <CardDescription>Guardrails to prevent unintended writes or production access.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField control={form.control} name="blockProductionUrls" render={({ field }) => (
                <FormItem className="flex items-center justify-between gap-4 rounded-lg border p-4">
                  <div>
                    <FormLabel className="text-sm font-medium">Block Production URLs</FormLabel>
                    <FormDescription className="text-xs">
                      Reject any environment URL that does not contain "stage", "qa", "dev", "staging", or "localhost". Recommended: ON.
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} data-testid="switch-block-production" />
                  </FormControl>
                </FormItem>
              )} />
              <Separator />
              <FormField control={form.control} name="defaultReadOnly" render={({ field }) => (
                <FormItem className="flex items-center justify-between gap-4 rounded-lg border p-4">
                  <div>
                    <FormLabel className="text-sm font-medium">Default Read-Only Mode</FormLabel>
                    <FormDescription className="text-xs">
                      All test flows are read-only by default. Destructive journeys must be explicitly enabled per run. Recommended: ON.
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} data-testid="switch-read-only" />
                  </FormControl>
                </FormItem>
              )} />
            </CardContent>
          </Card>

          <Button type="submit" disabled={updateSettings.isPending} data-testid="button-save-settings">
            <Save className="w-4 h-4 mr-2" />
            {updateSettings.isPending ? "Saving..." : "Save Settings"}
          </Button>
        </form>
      </Form>
    </div>
  );
}
