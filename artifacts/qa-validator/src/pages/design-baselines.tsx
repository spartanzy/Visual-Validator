import { useState, useRef } from "react";
import { useListPageMappings, getListPageMappingsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { EmptyState } from "@/components/empty-state";
import { Image as ImageIcon, Upload, Info, CheckCircle2, XCircle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";

export function DesignBaselines() {
  const { data: mappings, isLoading } = useListPageMappings();
  const [uploading, setUploading] = useState<number | null>(null);
  const fileRefs = useRef<Record<number, HTMLInputElement | null>>({});
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleUpload = async (id: number, file: File) => {
    setUploading(id);
    const formData = new FormData();
    formData.append("screenshot", file);
    try {
      const res = await fetch(`/api/page-mappings/${id}/upload-design`, { method: "POST", body: formData });
      if (!res.ok) throw new Error("Upload failed");
      await queryClient.invalidateQueries({ queryKey: getListPageMappingsQueryKey() });
      toast({ title: "Design baseline uploaded", description: `Uploaded for page #${id}` });
    } catch {
      toast({ title: "Upload failed", description: "Please try again.", variant: "destructive" });
    } finally {
      setUploading(null);
    }
  };

  if (isLoading) return <Skeleton className="h-64 w-full" />;

  const withDesign = mappings?.filter(m => m.designScreenshotPath) ?? [];
  const withoutDesign = mappings?.filter(m => !m.designScreenshotPath) ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Design Baselines</h1>
        <p className="text-muted-foreground mt-2">Upload approved Figma screenshots as visual baselines for each page.</p>
      </div>

      <Alert>
        <Info className="w-4 h-4" />
        <AlertDescription>
          <strong>Visual comparison rule:</strong> QA screenshots are compared against these approved design baselines — not against Stage. Stage is used only for functional comparison. Upload the approved Figma export for each page before running validation.
        </AlertDescription>
      </Alert>

      {!mappings?.length ? (
        <EmptyState
          icon={<ImageIcon className="w-6 h-6" />}
          title="No page mappings configured"
          description="Add page mappings first, then upload approved design screenshots for each page."
        />
      ) : (
        <>
          {withoutDesign.length > 0 && (
            <div>
              <h2 className="text-base font-semibold mb-3 flex items-center gap-2">
                <XCircle className="w-4 h-4 text-destructive" />
                Missing baselines ({withoutDesign.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {withoutDesign.map((pm) => (
                  <Card key={pm.id} className="border-dashed" data-testid={`card-design-baseline-${pm.id}`}>
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <CardTitle className="text-sm">{pm.pageName}</CardTitle>
                          <CardDescription className="text-xs mt-0.5">{pm.moduleName}</CardDescription>
                        </div>
                        <Badge variant="secondary" className="text-xs shrink-0">Missing</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground font-mono mt-1">{pm.qaPath}</p>
                    </CardHeader>
                    <CardContent>
                      <div className="h-32 flex items-center justify-center rounded-md bg-muted border border-dashed mb-3">
                        <ImageIcon className="w-8 h-8 text-muted-foreground/40" />
                      </div>
                      <input
                        ref={el => { fileRefs.current[pm.id] = el; }}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleUpload(pm.id, file);
                        }}
                        data-testid={`input-file-${pm.id}`}
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full"
                        disabled={uploading === pm.id}
                        onClick={() => fileRefs.current[pm.id]?.click()}
                        data-testid={`button-upload-design-${pm.id}`}
                      >
                        <Upload className="w-3 h-3 mr-2" />
                        {uploading === pm.id ? "Uploading..." : "Upload Figma Export"}
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {withDesign.length > 0 && (
            <div>
              <h2 className="text-base font-semibold mb-3 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-green-600" />
                Baselines ready ({withDesign.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {withDesign.map((pm) => (
                  <Card key={pm.id} data-testid={`card-design-baseline-ready-${pm.id}`}>
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <CardTitle className="text-sm">{pm.pageName}</CardTitle>
                          <CardDescription className="text-xs mt-0.5">{pm.moduleName}</CardDescription>
                        </div>
                        <Badge className="text-xs shrink-0 bg-green-600">Ready</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground font-mono mt-1">{pm.qaPath}</p>
                    </CardHeader>
                    <CardContent>
                      <div className="h-32 flex items-center justify-center rounded-md bg-muted mb-3 overflow-hidden">
                        <img src={pm.designScreenshotPath!} alt={pm.pageName} className="max-h-full max-w-full object-contain" />
                      </div>
                      <input
                        ref={el => { fileRefs.current[pm.id] = el; }}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleUpload(pm.id, file);
                        }}
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full"
                        disabled={uploading === pm.id}
                        onClick={() => fileRefs.current[pm.id]?.click()}
                      >
                        <Upload className="w-3 h-3 mr-2" />
                        Replace
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
