import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Player, PlayerAttributes, PlayerWithAttributes, PlayerContact } from '@/types';
import { toast } from 'sonner';
import { useCurrentTeam } from './useTeams';
import { isDemoMode, getDemoPlayers, patchDemoPlayer, patchDemoAttributes } from '@/lib/demoTeam';

// Calculate age from birthday
function calculateAge(birthday: string | null): number | undefined {
  if (!birthday) return undefined;
  const birthDate = new Date(birthday);
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
}

export function usePlayers() {
  const queryClient = useQueryClient();
  const { currentTeam } = useCurrentTeam();

  const { data: players = [], isLoading, error } = useQuery({
    queryKey: ['players', currentTeam?.id],
    queryFn: async (): Promise<PlayerWithAttributes[]> => {
      if (!currentTeam?.id) return [];
      if (isDemoMode()) return getDemoPlayers();
      
      const { data: playersData, error: playersError } = await supabase
        .from('players')
        .select('*')
        .eq('team_id', currentTeam.id)
        .order('name');

      if (playersError) throw playersError;

      const playerIds = (playersData || []).map(player => player.id);
      if (playerIds.length === 0) return [];

      // Try to fetch attributes (coaches only)
      const [attributesResult, contactsResult] = await Promise.all([
        supabase.from('player_attributes').select('*').in('player_id', playerIds),
        supabase.from('player_contacts').select('*').in('player_id', playerIds).order('contact_order'),
      ]);
      if (contactsResult.error) throw contactsResult.error;
      const attributesData = attributesResult.data;
      const contactsData = contactsResult.data;
      const attributesByPlayer = new Map((attributesData || []).map(attribute => [attribute.player_id, attribute]));
      const contactsByPlayer = new Map<string, PlayerContact[]>();
      for (const contact of (contactsData || []) as PlayerContact[]) {
        const existing = contactsByPlayer.get(contact.player_id) || [];
        existing.push(contact);
        contactsByPlayer.set(contact.player_id, existing);
      }

      const players = (playersData as Player[]).map((player) => {
        const attrs = attributesByPlayer.get(player.id) as PlayerAttributes | undefined;
        const contacts = contactsByPlayer.get(player.id) || [];
        const composite = attrs 
          ? attrs.speed + attrs.catching + attrs.listening + attrs.leadership + attrs.defense + attrs.athleticism + attrs.attitude
          : undefined;
        const horse = attrs
          ? attrs.speed + attrs.defense + attrs.athleticism
          : undefined;

        return {
          ...player,
          string_assignment: (player as Player & { string_assignment?: number }).string_assignment ?? 2,
          attributes: attrs,
          contacts,
          composite_score: composite,
          horse_score: horse,
          calculated_age: calculateAge(player.birthday),
        };
      });

      return players;
    },
  });

  const updatePlayer = useMutation({
    mutationFn: async (player: Partial<Player> & { id: string }) => {
      const { id, ...updates } = player;
      if (isDemoMode()) { patchDemoPlayer(id, updates); return; }
      const { error } = await supabase
        .from('players')
        .update(updates as never)
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['players'] });
      toast.success('Player updated');
    },
    onError: (error) => {
      toast.error('Failed to update player: ' + error.message);
    },
  });

  const updateAttributes = useMutation({
    mutationFn: async (attrs: Partial<PlayerAttributes> & { player_id: string }) => {
      if (isDemoMode()) { patchDemoAttributes(attrs.player_id, attrs); return; }
      // First check if row exists
      const { data: existing } = await supabase
        .from('player_attributes')
        .select('id')
        .eq('player_id', attrs.player_id)
        .maybeSingle();

      if (existing) {
        // Update existing row
        const { error } = await supabase
          .from('player_attributes')
          .update(attrs)
          .eq('player_id', attrs.player_id);
        if (error) throw error;
      } else {
        // Insert new row with defaults (1-5 range requires valid values)
        const { error } = await supabase
          .from('player_attributes')
          .insert({
            player_id: attrs.player_id,
            speed: 3,
            catching: 3,
            listening: 3,
            leadership: 3,
            defense: 3,
            athleticism: 3,
            attitude: 3,
            ...attrs,
          });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['players'] });
      toast.success('Attributes updated');
    },
    onError: (error) => {
      toast.error('Failed to save rating: ' + error.message);
    },
  });

  const toggleAvailability = useMutation({
    mutationFn: async ({ id, availability }: { id: string; availability: boolean }) => {
      if (isDemoMode()) { patchDemoPlayer(id, { availability }); return; }
      const { error } = await supabase
        .from('players')
        .update({ availability })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['players'] });
    },
    onError: (error) => {
      toast.error('Failed to toggle availability: ' + error.message);
    },
  });

  const availablePlayers = players.filter(p => p.availability);

  return {
    players,
    availablePlayers,
    isLoading,
    error,
    updatePlayer,
    updateAttributes,
    toggleAvailability,
  };
}
