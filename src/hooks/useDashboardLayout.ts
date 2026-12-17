import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';

export interface DashboardLayout {
  enabledCards: string[];
  cardOrder: string[];
}

const DEFAULT_LAYOUT: DashboardLayout = {
  enabledCards: [
    'skills', 'gameday', 'stats', 'analytics', 
    'whiteboard', 'data', 'roster', 'games', 
    'media', 'calendar', 'rules', 'docs'
  ],
  cardOrder: [
    'skills', 'gameday', 'stats', 'analytics', 
    'whiteboard', 'data', 'roster', 'games', 
    'media', 'calendar', 'rules', 'docs'
  ],
};

const STORAGE_KEY = 'coachcompass-dashboard-layout';

export function useDashboardLayout() {
  const { user } = useAuth();
  const [layout, setLayout] = useState<DashboardLayout>(DEFAULT_LAYOUT);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load layout from localStorage on mount
  useEffect(() => {
    if (user) {
      const stored = localStorage.getItem(`${STORAGE_KEY}-${user.id}`);
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          // Merge in any new cards that were added after the layout was saved
          const allCardIds = DASHBOARD_CARDS.map(c => c.id);
          const savedEnabled: string[] = parsed.enabledCards || [];
          const savedOrder: string[] = parsed.cardOrder || [];
          const newCards = allCardIds.filter(id => !savedOrder.includes(id));
          setLayout({
            enabledCards: [...savedEnabled, ...newCards],
            cardOrder: [...savedOrder, ...newCards],
          });
        } catch {
          setLayout(DEFAULT_LAYOUT);
        }
      }
    }
    setIsLoaded(true);
  }, [user]);

  // Save layout to localStorage
  const saveLayout = (newLayout: Partial<DashboardLayout>) => {
    const updated = { ...layout, ...newLayout };
    setLayout(updated);
    if (user) {
      localStorage.setItem(`${STORAGE_KEY}-${user.id}`, JSON.stringify(updated));
    }
  };

  // Toggle a card on/off
  const toggleCard = (cardId: string) => {
    const newEnabledCards = layout.enabledCards.includes(cardId)
      ? layout.enabledCards.filter(id => id !== cardId)
      : [...layout.enabledCards, cardId];
    saveLayout({ enabledCards: newEnabledCards });
  };

  // Check if a card is enabled
  const isCardEnabled = (cardId: string) => layout.enabledCards.includes(cardId);

  // Reset to default layout
  const resetLayout = () => {
    setLayout(DEFAULT_LAYOUT);
    if (user) {
      localStorage.removeItem(`${STORAGE_KEY}-${user.id}`);
    }
  };

  // Reorder cards
  const reorderCards = (newOrder: string[]) => {
    saveLayout({ cardOrder: newOrder });
  };

  return {
    layout,
    isLoaded,
    toggleCard,
    isCardEnabled,
    resetLayout,
    reorderCards,
    saveLayout,
  };
}

export interface DashboardCard {
  id: string;
  label: string;
  description: string;
  icon: string;
  requiresCoach?: boolean;
  requiresAdmin?: boolean;
  moduleKey?: string;
}

export const DASHBOARD_CARDS: DashboardCard[] = [
  { id: 'skills', label: 'Player Skills', description: 'Rate and track player abilities', icon: 'Sliders', requiresCoach: true, moduleKey: 'skills' },
  { id: 'gameday', label: 'Game Day', description: 'Lineups and depth charts', icon: 'CalendarDays', requiresCoach: true, moduleKey: 'gameday' },
  { id: 'stats', label: 'Stats', description: 'Tap to track game stats', icon: 'BarChart3' },
  { id: 'analytics', label: 'Analytics', description: 'Team trends and insights', icon: 'PieChart', requiresCoach: true, moduleKey: 'analytics' },
  { id: 'whiteboard', label: 'Whiteboard', description: 'Plays and routes', icon: 'Layout', requiresCoach: true, moduleKey: 'whiteboard' },
  { id: 'data', label: 'Data Hub', description: 'Tables and editing', icon: 'Database', requiresCoach: true, moduleKey: 'datahub' },
  { id: 'roster', label: 'Roster', description: 'Manage team roster', icon: 'Users', requiresAdmin: true },
  { id: 'games', label: 'History', description: 'Past game records', icon: 'History', requiresCoach: true, moduleKey: 'games' },
  { id: 'calendar', label: 'Calendar', description: 'League schedule', icon: 'Calendar' },
  { id: 'media', label: 'Media Hub', description: 'Photos and videos', icon: 'Camera' },
  { id: 'rules', label: 'Rules', description: 'Quick reference', icon: 'BookOpen', moduleKey: 'rules' },
  { id: 'docs', label: 'Documentation', description: 'User guide', icon: 'Book' },
];
