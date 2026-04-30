import { Home, Wind, BarChart3, Activity, User, Moon, Map, Navigation } from "lucide-react";
import { useLocation } from "wouter";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";

interface NavItem {
  icon: React.ReactNode;
  label: string;
  path: string;
  testId: string;
}

export function BottomNavigation() {
  const [location] = useLocation();
  const { t } = useTranslation();

  const navItems: NavItem[] = [
    {
      icon: <Home className="w-6 h-6" />,
      label: t("nav.home"),
      path: "/",
      testId: "nav-home"
    },
    {
      icon: <Activity className="w-6 h-6" />,
      label: t("nav.track"),
      path: "/track",
      testId: "nav-track"
    },
    {
      icon: <Moon className="w-6 h-6" />,
      label: t("nav.sleep"),
      path: "/sleep",
      testId: "nav-sleep"
    },
    {
      icon: <BarChart3 className="w-6 h-6" />,
      label: t("nav.analytics"),
      path: "/dashboard",
      testId: "nav-analytics"
    },
    {
      icon: <Navigation className="w-6 h-6" />,
      label: t("nav.journey"),
      path: "/journey",
      testId: "nav-journey"
    },
    {
      icon: <Map className="w-6 h-6" />,
      label: t("nav.healthMap"),
      path: "/health-map",
      testId: "nav-health-map"
    },
    {
      icon: <User className="w-6 h-6" />,
      label: t("nav.profile"),
      path: "/profile",
      testId: "nav-profile"
    }
  ];

  return (
    <nav 
      className="fixed bottom-0 left-0 right-0 bg-[#cce4f0] border-t-2 border-[#2d9abe] z-50"
      data-testid="bottom-navigation"
    >
      <div className="flex justify-around items-center h-20 max-w-screen-xl mx-auto px-2">
        {navItems.map((item) => {
          const isActive = location === item.path;
          
          return (
            <Link
              key={item.path}
              href={item.path}
              data-testid={item.testId}
              aria-label={item.label}
              aria-current={isActive ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-1 min-w-[44px] min-h-[44px] px-2 py-2 rounded-lg transition-colors ${
                isActive
                  ? "text-[#05426a] bg-white/50"
                  : "text-[#2d9abe] hover:text-[#05426a] hover:bg-white/30"
              }`}
            >
              <span aria-hidden="true">{item.icon}</span>
              <span className="text-[10px] font-medium">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
