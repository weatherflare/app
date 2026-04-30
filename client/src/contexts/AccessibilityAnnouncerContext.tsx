import { createContext, useContext, useState, useCallback } from "react";

type Politeness = "polite" | "assertive";

interface AccessibilityAnnouncerContextType {
  announce: (message: string, politeness?: Politeness) => void;
}

const AccessibilityAnnouncerContext = createContext<AccessibilityAnnouncerContextType | null>(null);

export function AccessibilityAnnouncerProvider({ children }: { children: React.ReactNode }) {
  const [politeMessage, setPoliteMessage] = useState("");
  const [assertiveMessage, setAssertiveMessage] = useState("");

  const announce = useCallback((message: string, politeness: Politeness = "polite") => {
    if (politeness === "assertive") {
      setAssertiveMessage(message);
      setTimeout(() => setAssertiveMessage(""), 100);
    } else {
      setPoliteMessage(message);
      setTimeout(() => setPoliteMessage(""), 100);
    }
  }, []);

  return (
    <AccessibilityAnnouncerContext.Provider value={{ announce }}>
      {children}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {politeMessage}
      </div>
      <div aria-live="assertive" aria-atomic="true" className="sr-only">
        {assertiveMessage}
      </div>
    </AccessibilityAnnouncerContext.Provider>
  );
}

export function useAnnouncer() {
  const context = useContext(AccessibilityAnnouncerContext);
  if (!context) {
    throw new Error("useAnnouncer must be used within AccessibilityAnnouncerProvider");
  }
  return context;
}
