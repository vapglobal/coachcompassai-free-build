import { useState, useEffect } from "react";
import { scrollToSection } from "@/hooks/useActiveSection";
import { Button } from "@/components/ui/button";
import { 
  Menu, X, ChevronUp, Layers, Compass, Play, 
  HelpCircle, Sparkles, Shield, Trophy
} from "lucide-react";

interface SectionItem {
  id: string;
  label: string;
  icon: React.ElementType;
}

const SECTIONS: SectionItem[] = [
  { id: "sports", label: "Sports & Playbooks", icon: Layers },
  { id: "tour", label: "Interactive Tour", icon: Compass },
  { id: "screens", label: "App Screens", icon: Play },
  { id: "how", label: "How It Works", icon: Sparkles },
  { id: "features", label: "Sideline Features", icon: Shield },
  { id: "faq", label: "FAQ", icon: HelpCircle },
];

export function LandingJumpNav({ activeSection }: { activeSection: string | null }) {
  const [isOpen, setIsOpen] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 400);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleJump = (id: string) => {
    window.history.replaceState(null, "", `#${id}`);
    scrollToSection(id);
    setIsOpen(false);
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-2 print:hidden">
      {/* Scroll to Top Button */}
      {showScrollTop && (
        <Button
          type="button"
          size="icon"
          variant="outline"
          onClick={scrollToTop}
          aria-label="Scroll to top"
          className="h-10 w-10 rounded-full border-border/80 bg-background/90 shadow-lg backdrop-blur transition-all duration-200 hover:scale-105 hover:bg-card"
        >
          <ChevronUp className="h-5 w-5 text-foreground" />
        </Button>
      )}

      {/* Floating Section Menu Dropdown */}
      {isOpen && (
        <div 
          className="mb-2 w-56 rounded-xl border border-border/80 bg-background/95 p-2 shadow-2xl backdrop-blur-md animate-in fade-in zoom-in-95 duration-150"
          role="menu"
          aria-label="Jump to section"
        >
          <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground border-b border-border/60">
            Jump to Section
          </div>
          <div className="mt-1 flex flex-col gap-0.5">
            {SECTIONS.map(({ id, label, icon: Icon }) => {
              const isActive = activeSection === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleJump(id)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors ${
                    isActive
                      ? "bg-primary text-primary-foreground font-bold shadow-sm"
                      : "text-foreground/80 hover:bg-secondary hover:text-foreground"
                  }`}
                  role="menuitem"
                >
                  <Icon className={`h-4 w-4 shrink-0 ${isActive ? "text-primary-foreground" : "text-primary"}`} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Floating Trigger Button */}
      <Button
        type="button"
        size="sm"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-label="Toggle section navigation menu"
        className="flex items-center gap-2 rounded-full border border-primary/40 bg-card px-4 py-2.5 text-xs font-bold text-foreground shadow-xl transition-all duration-200 hover:border-primary hover:bg-card/90 hover:scale-105"
      >
        {isOpen ? (
          <>
            <X className="h-4 w-4 text-primary" />
            <span>Close</span>
          </>
        ) : (
          <>
            <Menu className="h-4 w-4 text-primary" />
            <span>Jump to Section</span>
          </>
        )}
      </Button>
    </div>
  );
}
