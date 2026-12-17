import { useEffect, useRef, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { FieldPosition, PlayerRoute, DrawingPath, PlayType } from '@/types/playbook';
import { RealtimeChannel } from '@supabase/supabase-js';

interface WhiteboardState {
  positions: FieldPosition[];
  routes: PlayerRoute[];
  drawings: DrawingPath[];
  playType: PlayType;
  selectedFormationId?: string;
  selectedPlayId?: string;
}

interface PresenceState {
  coach_id: string;
  coach_name: string;
  color: string;
  cursor?: { x: number; y: number };
  last_active: string;
}

interface UseWhiteboardRealtimeProps {
  roomId: string;
  userId: string;
  userName: string;
  onStateChange?: (state: WhiteboardState) => void;
}

const COACH_COLORS = [
  '#FF1493', // Hot Pink
  '#00BFFF', // Deep Sky Blue
  '#FFD700', // Gold
  '#00FF7F', // Spring Green
  '#FF6B6B', // Coral
  '#9B59B6', // Purple
];

export function useWhiteboardRealtime({
  roomId,
  userId,
  userName,
  onStateChange,
}: UseWhiteboardRealtimeProps) {
  const channelRef = useRef<RealtimeChannel | null>(null);
  const [connectedCoaches, setConnectedCoaches] = useState<PresenceState[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const colorRef = useRef<string>(COACH_COLORS[Math.floor(Math.random() * COACH_COLORS.length)]);
  
  // Store callback in ref to avoid re-triggering effect
  const onStateChangeRef = useRef(onStateChange);
  onStateChangeRef.current = onStateChange;

  // Broadcast whiteboard state to all connected coaches
  const broadcastState = useCallback((state: Partial<WhiteboardState>) => {
    if (!channelRef.current) return;
    
    channelRef.current.send({
      type: 'broadcast',
      event: 'whiteboard_update',
      payload: {
        ...state,
        sender_id: userId,
        timestamp: Date.now(),
      },
    });
  }, [userId]);

  // Broadcast cursor position
  const broadcastCursor = useCallback((x: number, y: number) => {
    if (!channelRef.current) return;
    
    channelRef.current.track({
      coach_id: userId,
      coach_name: userName,
      color: colorRef.current,
      cursor: { x, y },
      last_active: new Date().toISOString(),
    });
  }, [userId, userName]);

  // Connect to realtime channel - stable dependencies only
  useEffect(() => {
    if (!roomId || !userId) return;

    const channel = supabase.channel(`whiteboard:${roomId}`, {
      config: {
        presence: { key: userId },
        broadcast: { self: false },
      },
    });

    // Handle presence sync
    channel.on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState<PresenceState>();
      const coaches: PresenceState[] = [];
      
      Object.values(state).forEach((presences) => {
        presences.forEach((presence) => {
          if (presence.coach_id !== userId) {
            coaches.push(presence);
          }
        });
      });
      
      setConnectedCoaches(coaches);
      console.log('[Whiteboard] Presence sync:', coaches.length, 'other coaches');
    });

    // Handle presence join
    channel.on('presence', { event: 'join' }, ({ newPresences }) => {
      console.log('[Whiteboard] Coach joined:', newPresences);
    });

    // Handle presence leave
    channel.on('presence', { event: 'leave' }, ({ leftPresences }) => {
      console.log('[Whiteboard] Coach left:', leftPresences);
    });

    // Handle whiteboard updates from other coaches
    channel.on('broadcast', { event: 'whiteboard_update' }, ({ payload }) => {
      if (payload.sender_id === userId) return;
      
      console.log('[Whiteboard] Received update from:', payload.sender_id);
      onStateChangeRef.current?.(payload as WhiteboardState);
    });

    // Subscribe and track presence
    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        setIsConnected(true);
        console.log('[Whiteboard] Connected to room:', roomId);
        
        await channel.track({
          coach_id: userId,
          coach_name: userName,
          color: colorRef.current,
          last_active: new Date().toISOString(),
        });
      }
    });

    channelRef.current = channel;

    return () => {
      console.log('[Whiteboard] Disconnecting from room:', roomId);
      channel.unsubscribe();
      channelRef.current = null;
      setIsConnected(false);
    };
  }, [roomId, userId, userName]); // Removed onStateChange - using ref instead

  return {
    isConnected,
    connectedCoaches,
    broadcastState,
    broadcastCursor,
    myColor: colorRef.current,
  };
}
