import { useState } from "react";
import { useListPageMappings, useCreatePageMapping, useUpdatePageMapping, useDeletePageMapping, getListPageMappingsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/empty-state";
import { FileText, Plus, Pencil, Trash2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";

const pmSchema = z.object({
  moduleName: z.string().min(1, "Module is required"),
  pageName: z.string().min(1, "Page name is required"),
  stagePath: z.string().min(1, "Stage path is required"),
  qaPath: z.string().min(1, "QA path is required"),
  viewport: z.string().optional(),
  notes: z.string().optional(),
});

type PMForm = z.infer<typeof pmSchema>;

export function PageMappings() {
  const { data: mappings, isLoading } = useListPageMappings();
  const [isOpen, setIsOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createPM = useCreatePageMapping();
  const updatePM = useUpdatePageMapping();
  const deletePM = useDeletePageMapping();

  const form = useForm<PMForm>({
    resolver: zodResolver(pmSchema),
    defaultValues: { moduleName: "", pageName: "", stagePath: "/", qaPath: "/", viewport: "1280x720", notes: "" },
  });

  const onSubmit = (data: PMForm) => {
    if (editingId) {
      updatePM.mutate({ id: editingId, data }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListPageMappingsQueryKey() });
          setIsOpen(false);
          toast({ title: "Page mapping updated" });
        },
      });
    } else {
      createPM.mutate({ data }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListPageMappingsQueryKey() });
          setIsOpen(false);
          toast({ title: "Page mapping created" });
        },
      });
    }
  };

  const handleOpenNew = () => {
    setEditingId(null);
    form.reset({ moduleName: "", pageName: "", stagePath: "/", qaPath: "/", viewport: "1280x720", notes: "" });
    setIsOpen(true);
  };

  const handleDelete = (id: number) => {
    if (confirm("Delete this page mapping?")) {
      deletePM.mutate({ id }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListPageMappingsQueryKey() });
          toast({ title: "Page mapping deleted" });
        },
      });
    }
  };

  const modules = Array.from(new Set(mappings?.map(m => m.moduleName) ?? []));

  if (isLoading) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Page / Route Mapping</h1>
          <p className="text-muted-foreground mt-2">
            Map equivalent pages between Stage and QA environments for validation.
          </p>
        </div>
        <Button onClick={handleOpenNew} data-testid="button-add-page-mapping">
          <Plus className="w-4 h-4 mr-2" />
          Add Page
        </Button>
      </div>

      {modules.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {modules.map(m => <Badge key={m} variant="secondary">{m}</Badge>)}
        </div>
      )}

      {!mappings?.length ? (
        <EmptyState
          icon={<FileText className="w-6 h-6" />}
          title="No page mappings defined"
          description="Add pages to define which Stage and QA routes should be compared during validation runs."
          actionLabel="Add Page"
          onAction={handleOpenNew}
        />
      ) : (
        <div className="border rounded-md bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Module</TableHead>
                <TableHead>Page</TableHead>
                <TableHead>Stage Path</TableHead>
                <TableHead>QA Path</TableHead>
                <TableHead>Viewport</TableHead>
                <TableHead>Design</TableHead>
                <TableHead className="w-[100px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {mappings.map((pm) => (
                <TableRow key={pm.id} data-testid={`row-page-mapping-${pm.id}`}>
                  <TableCell>
                    <Badge variant="outline" className="font-mono text-xs">{pm.moduleName}</Badge>
                  </TableCell>
                  <TableCell className="font-medium">{pm.pageName}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{pm.stagePath}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{pm.qaPath}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{pm.viewport ?? "1280x720"}</TableCell>
                  <TableCell>
                    {pm.designScreenshotPath ? (
                      <Badge variant="default" className="text-xs">Uploaded</Badge>
                    ) : (
                      <Badge variant="secondary" className="text-xs">Missing</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-2">
                      <Button variant="ghost" size="icon" onClick={() => {
                        setEditingId(pm.id);
                        form.reset({ moduleName: pm.moduleName, pageName: pm.pageName, stagePath: pm.stagePath, qaPath: pm.qaPath, viewport: pm.viewport ?? "1280x720", notes: pm.notes ?? "" });
                        setIsOpen(true);
                      }} data-testid={`button-edit-page-mapping-${pm.id}`}>
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(pm.id)} className="text-destructive" data-testid={`button-delete-page-mapping-${pm.id}`}>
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
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Page Mapping" : "New Page Mapping"}</DialogTitle>
            <DialogDescription>Map a page between Stage and QA to enable comparison during runs.</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="moduleName" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Module</FormLabel>
                    <FormControl><Input placeholder="Auth, Products..." {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="pageName" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Page Name</FormLabel>
                    <FormControl><Input placeholder="Login Page" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="stagePath" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Stage Path</FormLabel>
                    <FormControl><Input placeholder="/login" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="qaPath" render={({ field }) => (
                  <FormItem>
                    <FormLabel>QA Path</FormLabel>
                    <FormControl><Input placeholder="/login" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <FormField control={form.control} name="viewport" render={({ field }) => (
                <FormItem>
                  <FormLabel>Viewport</FormLabel>
                  <FormControl><Input placeholder="1280x720" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="notes" render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes <span className="text-muted-foreground text-xs">(optional)</span></FormLabel>
                  <FormControl><Textarea placeholder="Any special considerations..." {...field} rows={2} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <div className="flex justify-end pt-2">
                <Button type="submit" disabled={createPM.isPending || updatePM.isPending} data-testid="button-submit-page-mapping">
                  Save Page
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
