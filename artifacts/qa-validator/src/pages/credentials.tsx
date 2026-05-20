import { useState } from "react";
import { useListCredentials, useListEnvironments, useCreateCredential, useUpdateCredential, useDeleteCredential, getListCredentialsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { EmptyState } from "@/components/empty-state";
import { Key, Plus, Pencil, Trash2, ShieldAlert } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";

const credSchema = z.object({
  environmentId: z.coerce.number().min(1, "Environment is required"),
  username: z.string().min(1, "Username is required"),
  passwordReferenceOnly: z.string().optional(),
});

type CredForm = z.infer<typeof credSchema>;

export function Credentials() {
  const { data: credentials, isLoading } = useListCredentials();
  const { data: environments } = useListEnvironments();
  const [isOpen, setIsOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createCred = useCreateCredential();
  const updateCred = useUpdateCredential();
  const deleteCred = useDeleteCredential();

  const form = useForm<CredForm>({
    resolver: zodResolver(credSchema),
    defaultValues: { environmentId: 0, username: "", passwordReferenceOnly: "" },
  });

  const onSubmit = (data: CredForm) => {
    if (editingId) {
      updateCred.mutate({ id: editingId, data: { username: data.username, passwordReferenceOnly: data.passwordReferenceOnly } }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListCredentialsQueryKey() });
          setIsOpen(false);
          toast({ title: "Credential updated" });
        },
      });
    } else {
      createCred.mutate({ data }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListCredentialsQueryKey() });
          setIsOpen(false);
          toast({ title: "Credential saved" });
        },
      });
    }
  };

  const handleOpenNew = () => {
    setEditingId(null);
    form.reset({ environmentId: 0, username: "", passwordReferenceOnly: "" });
    setIsOpen(true);
  };

  const handleDelete = (id: number) => {
    if (confirm("Delete this credential?")) {
      deleteCred.mutate({ id }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListCredentialsQueryKey() });
          toast({ title: "Credential deleted" });
        },
      });
    }
  };

  const envName = (id: number) => environments?.find(e => e.id === id)?.name ?? `Env #${id}`;
  const envType = (id: number) => environments?.find(e => e.id === id)?.type ?? "qa";

  if (isLoading) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Credentials</h1>
          <p className="text-muted-foreground mt-2">Login credentials for Stage and QA environments.</p>
        </div>
        <Button onClick={handleOpenNew} data-testid="button-add-credential">
          <Plus className="w-4 h-4 mr-2" />
          Add Credential
        </Button>
      </div>

      <Alert>
        <ShieldAlert className="w-4 h-4" />
        <AlertDescription>
          Passwords are stored as reference notes only and are never logged or transmitted in plain text. Use environment variables for actual automation secrets.
        </AlertDescription>
      </Alert>

      {!credentials?.length ? (
        <EmptyState
          icon={<Key className="w-6 h-6" />}
          title="No credentials configured"
          description="Add login credentials for your Stage and QA environments to enable authenticated test runs."
          actionLabel="Add Credential"
          onAction={handleOpenNew}
        />
      ) : (
        <div className="border rounded-md bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Environment</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Username</TableHead>
                <TableHead>Password</TableHead>
                <TableHead className="w-[100px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {credentials.map((cred) => (
                <TableRow key={cred.id} data-testid={`row-credential-${cred.id}`}>
                  <TableCell className="font-medium">{envName(cred.environmentId)}</TableCell>
                  <TableCell>
                    <Badge variant={envType(cred.environmentId) === "stage" ? "secondary" : "outline"}>
                      {envType(cred.environmentId).toUpperCase()}
                    </Badge>
                  </TableCell>
                  <TableCell>{cred.username}</TableCell>
                  <TableCell>
                    <span className="font-mono text-muted-foreground text-sm tracking-widest">
                      {cred.passwordReferenceOnly ? "••••••••" : <span className="italic text-xs">not set</span>}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-2">
                      <Button variant="ghost" size="icon" onClick={() => {
                        setEditingId(cred.id);
                        form.reset({ environmentId: cred.environmentId, username: cred.username, passwordReferenceOnly: "" });
                        setIsOpen(true);
                      }}>
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(cred.id)} className="text-destructive" data-testid={`button-delete-credential-${cred.id}`}>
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

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Credential" : "New Credential"}</DialogTitle>
            <DialogDescription>Passwords are stored as a reference note only — not in plain text.</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              {!editingId && (
                <FormField control={form.control} name="environmentId" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Environment</FormLabel>
                    <Select onValueChange={(v) => field.onChange(Number(v))} value={field.value ? String(field.value) : ""}>
                      <FormControl>
                        <SelectTrigger data-testid="select-environment">
                          <SelectValue placeholder="Select environment" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {environments?.map(e => (
                          <SelectItem key={e.id} value={String(e.id)}>{e.name} ({e.type})</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
              )}
              <FormField control={form.control} name="username" render={({ field }) => (
                <FormItem>
                  <FormLabel>Username / Email</FormLabel>
                  <FormControl>
                    <Input placeholder="qa-tester@example.com" {...field} data-testid="input-username" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="passwordReferenceOnly" render={({ field }) => (
                <FormItem>
                  <FormLabel>Password Reference <span className="text-muted-foreground text-xs">(reference note only)</span></FormLabel>
                  <FormControl>
                    <Input type="password" placeholder="Enter password reference" {...field} data-testid="input-password" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <div className="flex justify-end pt-2">
                <Button type="submit" disabled={createCred.isPending || updateCred.isPending} data-testid="button-submit-credential">
                  Save Credential
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
