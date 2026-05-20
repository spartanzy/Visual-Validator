import { LayoutDashboard, Globe, Key, FileText, Image as ImageIcon, Route, PlayCircle, BarChart3, ListChecks, Settings as SettingsIcon } from "lucide-react";
import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";

const navigation = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { name: "Environments", href: "/environments", icon: Globe },
  { name: "Credentials", href: "/credentials", icon: Key },
  { name: "Page Mappings", href: "/page-mappings", icon: FileText },
  { name: "Design Baselines", href: "/design-baselines", icon: ImageIcon },
  { name: "Journeys", href: "/journeys", icon: Route },
  { name: "Run Validation", href: "/run-validation", icon: PlayCircle },
  { name: "Reports", href: "/reports", icon: BarChart3 },
  { name: "Test Cases", href: "/test-cases", icon: ListChecks },
  { name: "Settings", href: "/settings", icon: SettingsIcon },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  return (
    <div className="flex min-h-screen w-full bg-muted/40">
      {/* Sidebar */}
      <aside className="w-64 border-r bg-background flex flex-col shrink-0">
        <div className="h-16 flex items-center px-6 border-b shrink-0">
          <div className="flex items-center gap-2 text-primary font-semibold">
            <ListChecks className="w-5 h-5" />
            <span>QA Validator</span>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {navigation.map((item) => {
            const isActive = location === item.href;
            const Icon = item.icon;
            
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 text-sm rounded-md transition-colors",
                  isActive
                    ? "bg-primary/10 text-primary font-medium"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Icon className="w-4 h-4" />
                {item.name}
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Main content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <div className="flex-1 overflow-y-auto p-8">
          <div className="max-w-6xl mx-auto">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
