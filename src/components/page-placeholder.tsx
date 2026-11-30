import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
export function PagePlaceholder({ title, description }: { title: string; description: string }) {
  return (
    <div className="space-y-6">
      <div><h2 className="text-2xl sm:text-3xl font-bold tracking-tight">{title}</h2><p className="text-muted-foreground mt-1">{description}</p></div>
      <Card><CardHeader><CardTitle>Phase 1 route — working</CardTitle><CardDescription>Navigation to this page works. Full features for this section are intentionally not started yet — Phase 1 only.</CardDescription></CardHeader>
      <CardContent className="text-sm text-muted-foreground">You reached this page via the sidebar / mobile menu. Use Dashboard in the navigation to go back.</CardContent></Card>
    </div>
  );
}
