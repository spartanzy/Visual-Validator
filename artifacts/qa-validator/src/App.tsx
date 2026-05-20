import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Layout } from "@/components/layout";
import NotFound from "@/pages/not-found";

import { Dashboard } from "@/pages/dashboard";
import { Environments } from "@/pages/environments";
import { Credentials } from "@/pages/credentials";
import { PageMappings } from "@/pages/page-mappings";
import { DesignBaselines } from "@/pages/design-baselines";
import { Journeys } from "@/pages/journeys";
import { RunValidation } from "@/pages/run-validation";
import { Reports } from "@/pages/reports";
import { TestCases } from "@/pages/test-cases";
import { Settings } from "@/pages/settings";

const queryClient = new QueryClient();

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/environments" component={Environments} />
        <Route path="/credentials" component={Credentials} />
        <Route path="/page-mappings" component={PageMappings} />
        <Route path="/design-baselines" component={DesignBaselines} />
        <Route path="/journeys" component={Journeys} />
        <Route path="/run-validation" component={RunValidation} />
        <Route path="/reports" component={Reports} />
        <Route path="/test-cases" component={TestCases} />
        <Route path="/settings" component={Settings} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
