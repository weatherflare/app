import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { TrackingWorkflowProvider } from "@/contexts/TrackingWorkflowContext";
import { AccessibilityAnnouncerProvider } from "@/contexts/AccessibilityAnnouncerContext";
import { LocationProvider } from "@/contexts/LocationContext";
import { SkipLink } from "@/components/SkipLink";
import { BottomNavigation } from "@/components/BottomNavigation";
import { ConsentGate } from "@/components/ConsentGate";
import { WelcomeWalkthrough, isWalkthroughComplete } from "@/components/WelcomeWalkthrough";
import NotFound from "@/pages/not-found";
import { Home } from "@/pages/Home";
import { Suspense, lazy, useState } from "react";

const Portal = lazy(() => import("@/pages/Portal"));

const Tracking = lazy(() => import("@/pages/Tracking").then(m => ({ default: m.Tracking })));
const Sleep = lazy(() => import("@/pages/Sleep").then(m => ({ default: m.Sleep })));
const History = lazy(() => import("@/pages/History"));
const Dashboard = lazy(() => import("@/pages/Dashboard").then(m => ({ default: m.Dashboard })));
const Breathe = lazy(() => import("@/pages/Breathe").then(m => ({ default: m.Breathe })));
const Profile = lazy(() => import("@/pages/Profile").then(m => ({ default: m.Profile })));
const HealthMap = lazy(() => import("@/pages/HealthMap").then(m => ({ default: m.HealthMap })));
const PrivacyControls = lazy(() => import("@/pages/PrivacyControls"));
const PrivacyNotice = lazy(() => import("@/pages/PrivacyNotice"));
const Terms = lazy(() => import("@/pages/Terms"));
const Accessibility = lazy(() => import("@/pages/Accessibility"));
const JourneyGuide = lazy(() => import("@/pages/Route").then(m => ({ default: m.JourneyGuide })));
const Help = lazy(() => import("@/pages/Help"));

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#1d6a8d]">
      <div className="text-white text-lg font-medium animate-pulse">Loading...</div>
    </div>
  );
}

function Router() {
  return (
    <>
      <SkipLink />
      <main id="main-content" className="min-h-screen pb-20">
        <Suspense fallback={<PageLoader />}>
          <Switch>
            <Route path="/" component={Home}/>
            <Route path="/breathe" component={Breathe}/>
            <Route path="/dashboard" component={Dashboard}/>
            <Route path="/track" component={Tracking}/>
            <Route path="/sleep" component={Sleep}/>
            <Route path="/history" component={History}/>
            <Route path="/health-map" component={HealthMap}/>
            <Route path="/profile" component={Profile}/>
            <Route path="/privacy-controls" component={PrivacyControls}/>
            <Route path="/privacy" component={PrivacyNotice}/>
            <Route path="/terms" component={Terms}/>
            <Route path="/journey" component={JourneyGuide}/>
            <Route path="/accessibility" component={Accessibility}/>
            <Route path="/help" component={Help}/>
            <Route component={NotFound} />
          </Switch>
        </Suspense>
      </main>
      <BottomNavigation />
    </>
  );
}

function WalkthroughGate({ children }: { children: React.ReactNode }) {
  const [showWalkthrough, setShowWalkthrough] = useState(() => !isWalkthroughComplete());

  if (showWalkthrough) {
    return <WelcomeWalkthrough onComplete={() => setShowWalkthrough(false)} />;
  }
  return <>{children}</>;
}

function PortalGate({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  if (location === "/portal") {
    return (
      <Suspense fallback={<PageLoader />}>
        <Portal />
      </Suspense>
    );
  }
  return <>{children}</>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <LocationProvider>
        <TooltipProvider>
          <AccessibilityAnnouncerProvider>
            <TrackingWorkflowProvider>
              <Toaster />
              <PortalGate>
                <ConsentGate>
                  <WalkthroughGate>
                    <Router />
                  </WalkthroughGate>
                </ConsentGate>
              </PortalGate>
            </TrackingWorkflowProvider>
          </AccessibilityAnnouncerProvider>
        </TooltipProvider>
      </LocationProvider>
    </QueryClientProvider>
  );
}

export default App;
