import { RoutePoint, FIELD_CONFIG } from '@/types/playbook';

// Field conversion constants
// SVG viewBox: 100 wide x 140 tall
// Playing field: 25 yards wide x 70 yards long (50 yards + 2x10 yard end zones)
// Y axis: 0 = top end zone, 140 = bottom end zone
// Playing area: y=20 to y=120 (100 units = 50 yards, so 2 units = 1 yard)
export const FIELD_SCALE = {
  yardsToUnitsY: 2,     // 1 yard = 2 SVG units vertically
  yardsToUnitsX: 4,     // 1 yard = 4 SVG units horizontally (100 units / 25 yards)
  fieldWidthYards: 25,
  fieldLengthYards: 70,
  playingFieldYards: 50,
};

// Convert yards to field units
export function yardsToFieldUnits(yards: number, axis: 'x' | 'y'): number {
  return yards * (axis === 'x' ? FIELD_SCALE.yardsToUnitsX : FIELD_SCALE.yardsToUnitsY);
}

// Route development speed (how quickly the play develops)
export type RouteSpeed = 'quick' | 'medium' | 'slow';

export interface RouteTemplate {
  id: string;
  name: string;
  shortName: string;
  category: 'quick' | 'medium' | 'deep' | 'special';
  description: string;
  points: RoutePoint[]; // Relative points from start (0,0) in FIELD UNITS
  yardsDepth: number;   // Depth in yards (primary distance)
  yardsWidth?: number;  // Horizontal distance in yards
  developmentSpeed: RouteSpeed; // How quickly the route develops
  color: string;
  icon?: string;
  isCustom?: boolean;   // User created route
}

// Visualization mode for routes
export type RouteVisualization = 
  | 'lines-arrows'      // Just lines with arrows at end
  | 'lines-icons'       // Lines with player icons moving
  | 'icons-only'        // Just player icons at current position
  | 'full';             // Lines, arrows, and icons (default)

// Routes are designed for a 5v5 flag football field
// Y axis: negative = upfield (toward opponent's end zone)
// X axis: positive = right, negative = left
// All routes start at (0, 0) and are translated to player position
// Distances are in FIELD UNITS (yardsToFieldUnits converts)

export const ROUTE_LIBRARY: RouteTemplate[] = [
  // QUICK ROUTES (0-5 yards) - Quick developing
  {
    id: 'slant',
    name: 'Slant',
    shortName: 'SLT',
    category: 'quick',
    description: 'Quick diagonal cut inside - 3 yards up, break inside',
    yardsDepth: 5,
    yardsWidth: 4,
    developmentSpeed: 'quick',
    points: [
      { x: 0, y: 0 },
      { x: 0, y: -6 },  // 3 yards upfield (3 * 2 = 6 units)
      { x: -16, y: -10 }, // Break inside ~4 yards
    ],
    color: '#00BFFF',
  },
  {
    id: 'quick-out',
    name: 'Quick Out',
    shortName: 'QO',
    category: 'quick',
    description: '3-step out - 4 yards up, break to sideline',
    yardsDepth: 4,
    yardsWidth: 5,
    developmentSpeed: 'quick',
    points: [
      { x: 0, y: 0 },
      { x: 0, y: -8 },  // 4 yards up
      { x: 20, y: -8 }, // Break out 5 yards (stop before sideline)
    ],
    color: '#FF6B6B',
  },
  {
    id: 'hitch',
    name: 'Hitch / Curl',
    shortName: 'HTH',
    category: 'quick',
    description: '5 yards up, turn back to QB',
    yardsDepth: 5,
    developmentSpeed: 'quick',
    points: [
      { x: 0, y: 0 },
      { x: 0, y: -10 }, // 5 yards up
      { x: 0, y: -8 },  // Turn back 1 yard
    ],
    color: '#9B59B6',
  },
  {
    id: 'bubble',
    name: 'Bubble Screen',
    shortName: 'BUB',
    category: 'quick',
    description: 'Lateral catch behind LOS - immediate throw',
    yardsDepth: -1,
    yardsWidth: 3,
    developmentSpeed: 'quick',
    points: [
      { x: 0, y: 0 },
      { x: -12, y: 2 }, // 3 yards lateral, 1 yard back
    ],
    color: '#F1C40F',
  },
  {
    id: 'flat',
    name: 'Flat',
    shortName: 'FLT',
    category: 'quick',
    description: 'Quick route to flat zone - 2 yards up, 4 yards out',
    yardsDepth: 2,
    yardsWidth: 4,
    developmentSpeed: 'quick',
    points: [
      { x: 0, y: 0 },
      { x: 16, y: -4 }, // 4 yards out, 2 yards up
    ],
    color: '#2ECC71',
  },

  // MEDIUM ROUTES (5-15 yards) - Medium developing
  {
    id: 'out',
    name: 'Out Route',
    shortName: 'OUT',
    category: 'medium',
    description: '8 yards up, break to sideline (stop 2 yards from boundary)',
    yardsDepth: 8,
    yardsWidth: 6,
    developmentSpeed: 'medium',
    points: [
      { x: 0, y: 0 },
      { x: 0, y: -16 },  // 8 yards up
      { x: 24, y: -16 }, // Break out 6 yards (but capped near sideline)
    ],
    color: '#E74C3C',
  },
  {
    id: 'in',
    name: 'In / Dig',
    shortName: 'IN',
    category: 'medium',
    description: '8 yards up, break inside across middle',
    yardsDepth: 8,
    yardsWidth: 8,
    developmentSpeed: 'medium',
    points: [
      { x: 0, y: 0 },
      { x: 0, y: -16 },   // 8 yards up
      { x: -32, y: -16 }, // Break in 8 yards
    ],
    color: '#3498DB',
  },
  {
    id: 'curl',
    name: 'Curl',
    shortName: 'CRL',
    category: 'medium',
    description: '10 yards up, curl back toward QB',
    yardsDepth: 10,
    developmentSpeed: 'medium',
    points: [
      { x: 0, y: 0 },
      { x: 0, y: -20 },  // 10 yards up
      { x: -4, y: -16 }, // Curl back 2 yards
    ],
    color: '#9B59B6',
  },
  {
    id: 'comeback',
    name: 'Comeback',
    shortName: 'CMB',
    category: 'medium',
    description: '12 yards up, come back toward sideline',
    yardsDepth: 12,
    yardsWidth: 3,
    developmentSpeed: 'slow',
    points: [
      { x: 0, y: 0 },
      { x: 0, y: -24 },  // 12 yards up
      { x: 12, y: -18 }, // Come back 3 yards out
    ],
    color: '#E67E22',
  },
  {
    id: 'cross',
    name: 'Crossing Route',
    shortName: 'CRS',
    category: 'medium',
    description: '6 yards up, cross entire field',
    yardsDepth: 6,
    yardsWidth: 15,
    developmentSpeed: 'medium',
    points: [
      { x: 0, y: 0 },
      { x: 0, y: -12 },   // 6 yards up
      { x: -60, y: -12 }, // Cross 15 yards
    ],
    color: '#1ABC9C',
  },

  // DEEP ROUTES (15+ yards) - Slow developing
  {
    id: 'go',
    name: 'Go / Fly',
    shortName: 'GO',
    category: 'deep',
    description: 'Sprint straight downfield 20+ yards',
    yardsDepth: 20,
    developmentSpeed: 'slow',
    points: [
      { x: 0, y: 0 },
      { x: 0, y: -40 }, // 20 yards deep
    ],
    color: '#FF1493',
  },
  {
    id: 'post',
    name: 'Post',
    shortName: 'PST',
    category: 'deep',
    description: '10 yards up, angle toward goalpost',
    yardsDepth: 18,
    yardsWidth: 6,
    developmentSpeed: 'slow',
    points: [
      { x: 0, y: 0 },
      { x: 0, y: -20 },   // 10 yards up
      { x: -16, y: -36 }, // Break toward post
    ],
    color: '#8E44AD',
  },
  {
    id: 'corner',
    name: 'Corner / Flag',
    shortName: 'CRN',
    category: 'deep',
    description: '10 yards up, angle to back pylon',
    yardsDepth: 18,
    yardsWidth: 6,
    developmentSpeed: 'slow',
    points: [
      { x: 0, y: 0 },
      { x: 0, y: -20 },  // 10 yards up
      { x: 20, y: -36 }, // Break to corner
    ],
    color: '#D35400',
  },
  {
    id: 'seam',
    name: 'Seam',
    shortName: 'SEM',
    category: 'deep',
    description: 'Split the seam between zones - 15 yards',
    yardsDepth: 15,
    developmentSpeed: 'slow',
    points: [
      { x: 0, y: 0 },
      { x: 4, y: -30 }, // 15 yards, slight angle
    ],
    color: '#16A085',
  },
  {
    id: 'wheel',
    name: 'Wheel',
    shortName: 'WHL',
    category: 'deep',
    description: 'Flat release, wheel up sideline',
    yardsDepth: 15,
    yardsWidth: 5,
    developmentSpeed: 'slow',
    points: [
      { x: 0, y: 0 },
      { x: 16, y: 0 },   // 4 yards out flat
      { x: 20, y: -30 }, // Wheel up sideline
    ],
    color: '#C0392B',
  },

  // SPECIAL ROUTES - Variable development
  {
    id: 'double-move',
    name: 'Double Move',
    shortName: 'DBL',
    category: 'special',
    description: 'Fake out at 5 yards, go deep',
    yardsDepth: 15,
    yardsWidth: 4,
    developmentSpeed: 'slow',
    points: [
      { x: 0, y: 0 },
      { x: 0, y: -10 },   // 5 yards up
      { x: 16, y: -10 },  // Fake out
      { x: 16, y: -30 },  // Go deep
    ],
    color: '#FF6B6B',
  },
  {
    id: 'option',
    name: 'Option Route',
    shortName: 'OPT',
    category: 'special',
    description: 'Read defense at 6 yards, break opposite coverage',
    yardsDepth: 6,
    yardsWidth: 5,
    developmentSpeed: 'medium',
    points: [
      { x: 0, y: 0 },
      { x: 0, y: -12 },   // 6 yards up
      { x: -20, y: -12 }, // Break opposite
    ],
    color: '#00CED1',
  },
  {
    id: 'drag',
    name: 'Drag',
    shortName: 'DRG',
    category: 'special',
    description: 'Low crossing at 3 yards',
    yardsDepth: 3,
    yardsWidth: 12,
    developmentSpeed: 'quick',
    points: [
      { x: 0, y: 0 },
      { x: 0, y: -6 },    // 3 yards up
      { x: -48, y: -6 },  // Cross 12 yards
    ],
    color: '#20B2AA',
  },
  {
    id: 'swing',
    name: 'Swing',
    shortName: 'SWG',
    category: 'special',
    description: 'RB swings out to flat, turns upfield',
    yardsDepth: 2,
    yardsWidth: 8,
    developmentSpeed: 'quick',
    points: [
      { x: 0, y: 0 },
      { x: 20, y: 2 },    // Swing out 5 yards
      { x: 28, y: -8 },   // Turn upfield
    ],
    color: '#32CD32',
  },
  {
    id: 'angle',
    name: 'Angle',
    shortName: 'ANG',
    category: 'special',
    description: 'RB releases inside 2 yards, angles back out',
    yardsDepth: 6,
    yardsWidth: 3,
    developmentSpeed: 'medium',
    points: [
      { x: 0, y: 0 },
      { x: -12, y: -4 },  // Release inside
      { x: -4, y: -14 },  // Angle out
    ],
    color: '#BA55D3',
  },
  {
    id: 'block',
    name: 'Block',
    shortName: 'BLK',
    category: 'special',
    description: 'Pass protection - hold position',
    yardsDepth: 0,
    developmentSpeed: 'quick',
    points: [
      { x: 0, y: 0 },
      { x: 0, y: 1 },  // Slight step back
    ],
    color: '#888888',
  },
];

// Speed factor for each route type (affects animation speed)
export const ROUTE_SPEED_FACTORS: Record<string, number> = {
  // Quick routes - slower, deliberate
  'flat': 0.65,
  'bubble': 0.6,
  'slant': 0.8,
  'hitch': 0.75,
  'quick-out': 0.8,
  
  // Medium routes - moderate speed
  'out': 0.85,
  'in': 0.85,
  'curl': 0.8,
  'comeback': 0.85,
  'cross': 0.8,
  
  // Deep routes - fast/sprint
  'go': 1.0,
  'post': 0.95,
  'corner': 0.95,
  'seam': 0.95,
  'wheel': 0.9,
  
  // Special routes - varies
  'double-move': 0.85,
  'option': 0.8,
  'drag': 0.7,
  'swing': 0.75,
  'angle': 0.75,
};

// Get speed factor for a route based on development speed
export function getRouteSpeedFactor(routeId: string): number {
  const route = ROUTE_LIBRARY.find(r => r.id === routeId);
  if (!route) return 0.85;
  
  switch (route.developmentSpeed) {
    case 'quick': return 1.2;  // Faster animation
    case 'medium': return 1.0;
    case 'slow': return 0.8;   // Slower animation
    default: return ROUTE_SPEED_FACTORS[routeId] || 0.85;
  }
}

// Get animation duration multiplier based on route speed
export function getRouteDuration(routeId: string): number {
  const route = ROUTE_LIBRARY.find(r => r.id === routeId);
  if (!route) return 1.0;
  
  switch (route.developmentSpeed) {
    case 'quick': return 0.7;  // 70% of base duration
    case 'medium': return 1.0;
    case 'slow': return 1.4;   // 140% of base duration
    default: return 1.0;
  }
}

// Helper to translate route points to field position
// Also handles clamping to field boundaries
export function translateRoute(
  route: RouteTemplate,
  playerX: number,
  playerY: number,
  flipX: boolean = false,
  clampToField: boolean = true
): RoutePoint[] {
  return route.points.map(p => {
    let x = flipX ? playerX - p.x : playerX + p.x;
    let y = playerY + p.y;
    
    // Clamp to field boundaries (leave 2 units from edges)
    if (clampToField) {
      x = Math.max(2, Math.min(98, x));
      y = Math.max(2, Math.min(138, y));
    }
    
    return { x, y };
  });
}

// Create a custom route with yard-based measurements
export function createCustomRoute(
  name: string,
  yardsDepth: number,
  yardsWidth: number = 0,
  direction: 'in' | 'out' = 'out',
  developmentSpeed: RouteSpeed = 'medium'
): RouteTemplate {
  const yUnits = yardsToFieldUnits(yardsDepth, 'y');
  const xUnits = yardsToFieldUnits(Math.abs(yardsWidth), 'x');
  const xDir = direction === 'in' ? -1 : 1;
  
  return {
    id: `custom-${Date.now()}`,
    name,
    shortName: name.slice(0, 3).toUpperCase(),
    category: yardsDepth <= 5 ? 'quick' : yardsDepth <= 12 ? 'medium' : 'deep',
    description: `${yardsDepth} yards deep, ${yardsWidth} yards ${direction}`,
    yardsDepth,
    yardsWidth,
    developmentSpeed,
    points: [
      { x: 0, y: 0 },
      { x: 0, y: -yUnits },
      ...(yardsWidth > 0 ? [{ x: xDir * xUnits, y: -yUnits }] : []),
    ],
    color: '#00BFFF',
    isCustom: true,
  };
}

// Get routes by category (sorted alphabetically)
export function getRoutesByCategory(category: RouteTemplate['category']): RouteTemplate[] {
  return ROUTE_LIBRARY
    .filter(r => r.category === category)
    .sort((a, b) => a.name.localeCompare(b.name));
}

// Search routes by query
export function searchRoutes(query: string): RouteTemplate[] {
  const lower = query.toLowerCase().trim();
  if (!lower) return ROUTE_LIBRARY;
  
  return ROUTE_LIBRARY.filter(r =>
    r.name.toLowerCase().includes(lower) ||
    r.shortName.toLowerCase().includes(lower) ||
    r.description.toLowerCase().includes(lower) ||
    r.id.toLowerCase().includes(lower)
  ).sort((a, b) => a.name.localeCompare(b.name));
}

// Find route by name (fuzzy match)
export function findRouteByName(name: string): RouteTemplate | undefined {
  const lower = name.toLowerCase().trim();
  return ROUTE_LIBRARY.find(r => 
    r.name.toLowerCase().includes(lower) ||
    r.shortName.toLowerCase() === lower ||
    r.id.toLowerCase() === lower
  );
}

// Get all routes sorted alphabetically
export function getAllRoutesSorted(): RouteTemplate[] {
  return [...ROUTE_LIBRARY].sort((a, b) => a.name.localeCompare(b.name));
}

// Get route info string with yards
export function getRouteDescription(route: RouteTemplate): string {
  const depth = route.yardsDepth || 0;
  const width = route.yardsWidth || 0;
  const speed = route.developmentSpeed || 'medium';
  
  let desc = `${depth} yds`;
  if (width > 0) desc += ` × ${width} yds`;
  desc += ` (${speed})`;
  
  return desc;
}
