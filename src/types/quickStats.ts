import { MetricType } from '@/types';

// Quick stat categories for sideline use
export const QUICK_STATS = {
  // Offensive big plays
  td: { 
    label: 'TD', 
    icon: '🏈', 
    emoji: '🔥',
    category: 'offense',
    description: 'Touchdown'
  },
  big_run: { 
    label: 'Run', 
    icon: '💨', 
    emoji: '⚡',
    category: 'offense',
    description: 'Big Run (10+ yards)'
  },
  big_catch: { 
    label: 'Catch', 
    icon: '🎯', 
    emoji: '✨',
    category: 'offense',
    description: 'Big Catch'
  },
  
  // Defensive plays
  flag_pull: { 
    label: 'Pull', 
    icon: '🚩', 
    emoji: '💪',
    category: 'defense',
    description: 'Flag Pull'
  },
  interception: { 
    label: 'INT', 
    icon: '🙌', 
    emoji: '🎉',
    category: 'defense',
    description: 'Interception'
  },
  
  // Attitude/Leadership (fun visuals)
  leadership_moment: { 
    label: 'Lead', 
    icon: '⭐', 
    emoji: '👑',
    category: 'attitude',
    description: 'Leadership Moment'
  },
} as const;

export type QuickStatKey = keyof typeof QUICK_STATS;

// Map quick stats to metric types for database storage
export const STAT_TO_METRIC: Record<QuickStatKey, MetricType> = {
  td: 'td',
  big_run: 'big_run',
  big_catch: 'big_catch',
  flag_pull: 'flag_pull',
  interception: 'interception',
  leadership_moment: 'leadership_moment',
};

// Get fun celebration feedback based on count
export function getCelebration(count: number): string {
  if (count >= 5) return '🌟🌟🌟';
  if (count >= 3) return '🔥🔥';
  if (count >= 2) return '💪';
  if (count >= 1) return '✓';
  return '';
}

// Get attitude emoji faces based on rating
export function getAttitudeEmoji(rating: number): string {
  const emojis = ['😔', '😐', '🙂', '😊', '😄', '🤩', '🌟', '🏆', '👑', '🔥'];
  return emojis[Math.min(rating - 1, 9)] || '😐';
}
