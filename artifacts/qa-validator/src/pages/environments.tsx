import { useState } from "react";
import { useListEnvironments, useCreateEnvironment, useUpdateEnvironment, useDeleteEnvironment, getListEnvironmentsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { EmptyState } from "@/components/empty-state";
import { Globe, Plus, Pencil, Trash2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Environment } from "@workspace/api-client-react/src/generated/api.schemas";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

const envSchema = z.object({
  name: z.string().min(1, "Name is required"),
  type: z.enum(["stage", "qa"]),
  baseUrl: z.string().url("Must be a valid URL")
});

export function Environments() {
  const { data: environments, isLoading } = useListEnvironments();
  const [isOpen, setIsOpen] = useState(false);
  const [editingEnv, setEditingEnv] = useState<Environment | null>(null);

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createEnv = useCreateEnvironment();
  const updateEnv = useUpdateEnvironment();
  const deleteEnv = useDeleteEnvironment();

  const form = useForm<z.infer<typeof envSchema>>({
    resolver: zodResolver(envSchema),
    defaultValues: {
      name: "",
      type: "qa",
      baseUrl: "https://"
    }
  });

  const onSubmit = (data: z.infer<typeof envSchema>) => {
    if (editingEnv) {
      updateEnv.mutate({ id: editingEnv.id, data }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListEnvironmentsQueryKey() });
          setIsOpen(false);
          toast({ title: "Environment updated" });
        }
      });
    } else {
      createEnv.mutate({ data }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListEnvironmentsQueryKey() });
          setIsOpen(false);
          toast({ title: "Environment created" });
        }
      });
    }
  };

  const handleEdit = (env: Environment) => {
    setEditingEnv(env);
    form.reset({
      name: env.name,
      type: env.type,
      baseUrl: env.baseUrl
    });
    setIsOpen(true);
  };

  const handleDelete = (id: number) => {
    if (confirm("Are you sure?")) {
      deleteEnv.mutate({ id }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListEnvironmentsQueryKey() });
          toast({ title: "Environment deleted" });
        }
      });
    }
  };

  const handleOpenNew = () => {
    setEditingEnv(null);
    form.reset({ name: "", type: "qa", baseUrl: "https://" });
    setIsOpen(true);
  };

  if (isLoading) {
    return <Skeleton className="h-64 w-full" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Environments</h1>
          <p className="text-muted-foreground mt-2">Manage Target Stage and QA URLs for testing.</p>
        </div>
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogTrigger asChild>
            <Button onClick={handleOpenNew}>
              <Plus className="w-4 h-4 mr-2" />
              Add Environment
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingEnv ? "Edit Environment" : "New Environment"}</DialogTitle>
              <DialogDescription>
                Configure a target environment to test against.
              </DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name</FormLabel>
                      <FormControl>
                        <Input placeholder="QA Subdomain 1" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Type</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="qa">QA</SelectItem>
                          <SelectItem value="stage">Stage</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="baseUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Base URL</FormLabel>
                      <FormControl>
                        <Input placeholder="https://qa.example.com" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="flex justify-end pt-4">
                  <Button type="submit" disabled={createEnv.isPending || updateEnv.isPending}>
                    Save Environment
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {!environments?.length ? (
        <EmptyState
          icon={<Globe className="w-6 h-6" />}
          title="No environments configured"
          description="Add your first environment to start defining test targets."
          actionLabel="Add Environment"
          onAction={handleOpenNew}
        />
      ) : (
        <div className="border rounded-md bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Base URL</TableHead>
                <TableHead className="w-[100px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {environments.map((env) => (
                <TableRow key={env.id}>
                  <TableCell className="font-medium">{env.name}</TableCell>
                  <TableCell>
                    <Badge variant={env.type === 'stage' ? 'secondary' : 'outline'}>
                      {env.type.toUpperCase()}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{env.baseUrl}</TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-2">
                      <Button variant="ghost" size="icon" onClick={() => handleEdit(env)}>
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(env.id)} className="text-destructive">
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
