import { isValidJoinCode, normalizeJoinCode } from '@/lib/teamAccess';

export const MEDIA_SHARE_ORIGIN = 'https://coachcompassai.com';
export const MEDIA_UUID = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const compactId = /^[A-Za-z0-9_-]{22}$/;
const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function encodeMediaId(uuid: string): string {
  if (!MEDIA_UUID.test(uuid)) throw new Error('Invalid media identifier');
  const bytes = uuid.replace(/-/g, '').match(/../g)!;
  return btoa(bytes.map(byte => String.fromCharCode(parseInt(byte, 16))).join(''))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeMediaId(token: string): string | null {
  if (!compactId.test(token)) return null;
  try {
    const hex = Array.from(atob(token.replace(/-/g, '+').replace(/_/g, '/') + '=='),
      char => char.charCodeAt(0).toString(16).padStart(2, '0')).join('');
    const uuid = [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
    return MEDIA_UUID.test(uuid) && encodeMediaId(uuid) === token ? uuid : null;
  } catch {
    return null;
  }
}

export function mediaDivision(config: unknown): {division: string; subdivision: string} {
  const data = config as {division?: unknown; subdivision?: unknown} | null;
  return {
    division: typeof data?.division === 'string' ? slug(data.division) : '',
    subdivision: typeof data?.subdivision === 'string' ? slug(data.subdivision) : '',
  };
}

export function privateMediaUrl(
  team: { id: string; name: string; sport?: string | null; league_name: string | null; season: string | null;
    config: unknown; join_code?: string | null; join_enabled?: boolean | null },
  item: { id: string; captured_at: string | null; created_at: string },
) {
  const config = team.config as { organization_name?: unknown } | null;
  const organization = typeof config?.organization_name === 'string' ? config.organization_name : team.league_name;
  const name = slug(organization || 'coachcompass');
  const league = name === 'marin-heat-girls-on-fire' ? 'marin-heat' : name || 'coachcompass';
  const {division, subdivision} = mediaDivision(team.config);
  const segments = ['m', 'private', slug(team.sport || 'sports') || 'sports', league, division,
    subdivision, slug(team.name) || 'team', encodeMediaId(item.id)].filter(Boolean);
  const join = team.join_enabled && team.join_code && isValidJoinCode(team.join_code)
    ? '?j=' + encodeURIComponent(normalizeJoinCode(team.join_code))
    : '';
  return MEDIA_SHARE_ORIGIN + '/' + segments.join('/') + join;
}
