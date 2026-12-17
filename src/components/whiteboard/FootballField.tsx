import { useRef, useState, useCallback, memo } from 'react';
import { FieldPosition, PlayerRoute, RoutePoint, DrawingPath } from '@/types/playbook';
import { DefensiveScheme, OpponentTeam, calculateOpponentSpeed } from '@/types/whiteboard';
import { ExchangeType, EXCHANGE_CONFIGS, BallExchange } from '@/types/playbookEnhanced';
import { RouteVisualization } from '@/data/routeLibrary';
import { cn } from '@/lib/utils';
import { triggerHaptic } from '@/lib/haptics';
import { pointAlongRoute, routeFraction } from '@/lib/routeAnimation';
import { SURFACE_BACKGROUND, needsDarkText, positionColor, positionLabel, type SurfaceId } from '@/lib/surfaces';
import type { DrillObject } from '@/lib/drills';
import { computeShadowDefense, type CoverageId } from '@/lib/shadowDefense';
import { SurfaceArt } from './SurfaceArt';
import { EquipmentSymbol } from './DrillEquipment';
import { ShadowDefenseLayer } from './DefensiveOverlay';

const clampTo = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// Minimum drag distance (in SVG units) to distinguish drag from click/double-click
const MIN_DRAG_DISTANCE = 3;

// Radius (SVG units) of the invisible touch target around each player.
export const PLAYER_HIT_RADIUS = 12;

/**
 * Pick the player nearest to a pointer (SVG units) within the hit radius.
 * Overlapping hit circles (tight formations such as Trips Right, receivers
 * 10 units apart) otherwise hand the tap to whichever player is drawn last.
 * Ties go to the earlier index. Returns null when nobody is in range.
 */
export function findNearestPlayerIndex(
  positions: ReadonlyArray<{ x: number; y: number }>,
  point: { x: number; y: number },
  radius: number = PLAYER_HIT_RADIUS,
): number | null {
  let best: number | null = null;
  let bestDist = Infinity;
  for (let i = 0; i < positions.length; i++) {
    const d = Math.hypot(positions[i].x - point.x, positions[i].y - point.y);
    if (d <= radius && d < bestDist) {
      best = i;
      bestDist = d;
    }
  }
  return best;
}

interface FootballFieldProps {
  positions: FieldPosition[];
  routes: PlayerRoute[];
  drawings?: DrawingPath[];
  onPositionDrag?: (index: number, x: number, y: number) => void;
  onDrawingAdd?: (path: DrawingPath) => void;
  onPositionClick?: (index: number) => void;
  onPositionDoubleClick?: (index: number) => void;
  onPositionLongPress?: (index: number) => void;
  isDrawingMode?: boolean;
  drawingColor?: string;
  /** Global timeline position 0..1 (elapsed / whole-play duration, see lib/routeAnimation). */
  animationProgress?: number;
  /** @deprecated Kept for callers; route speed now comes from routeSpeeds. */
  playerProgress?: Record<string, number>;
  /** Ground speed factor per route key (position name), default 1. */
  routeSpeeds?: Record<string, number>;
  showRushLine?: boolean;
  selectedPosition?: number;
  readonly?: boolean;
  defensiveScheme?: DefensiveScheme | null;
  opponentTeam?: OpponentTeam | null;
  showDefense?: boolean;
  // New props for visualization
  routeVisualization?: RouteVisualization;
  exchanges?: BallExchange[];
  showExchanges?: boolean;
  /** Playing surface markings (default: the flag-football field). */
  surface?: SurfaceId;
  /** Drill equipment drawn under the players; draggable when onObjectDrag is given. */
  objects?: DrillObject[];
  selectedObjectId?: string | null;
  onObjectDrag?: (id: string, x: number, y: number) => void;
  onObjectClick?: (id: string) => void;
  /** Tap on empty turf (not a player, object or drawing stroke). */
  onFieldTap?: (point: RoutePoint) => void;
  /** Faint shadow defense with its coverage; football surface only. */
  shadowDefense?: { coverage: CoverageId } | null;
  /** Crop of the 100 x 140 field to show (drills zoom in on their layout). */
  viewBox?: string;
  /** Shrinks the player markers (not the equipment) when the view is zoomed in. */
  markerScale?: number;
  /** Multiplier for route line widths (drills thin them out when zoomed in). */
  lineScale?: number;
  /** Measuring grid over the turf: a line every `stepYards` (2 field units = 1 yard), numbered when `labels`. */
  gridOverlay?: { stepYards: number; labels?: boolean; opacity?: number } | null;
}

// Memoized to prevent unnecessary re-renders that cause twitching
export const FootballField = memo(function FootballField({
  positions,
  routes,
  drawings = [],
  onPositionDrag,
  onDrawingAdd,
  onPositionClick,
  onPositionDoubleClick,
  onPositionLongPress,
  isDrawingMode = false,
  drawingColor = '#FF1493',
  animationProgress = 1,
  routeSpeeds,
  showRushLine = true,
  selectedPosition,
  readonly = false,
  defensiveScheme = null,
  opponentTeam = null,
  showDefense = true,
  routeVisualization = 'full',
  exchanges = [],
  showExchanges = true,
  surface = 'football',
  objects = [],
  selectedObjectId = null,
  onObjectDrag,
  onObjectClick,
  onFieldTap,
  shadowDefense = null,
  viewBox = '0 0 100 140',
  markerScale = 1,
  lineScale = 1,
  gridOverlay = null,
}: FootballFieldProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  const [draggingObj, setDraggingObj] = useState<string | null>(null);
  const objDragStart = useRef<RoutePoint | null>(null);
  const objMoved = useRef(false);
  const [hasDragged, setHasDragged] = useState(false);
  const [drawing, setDrawing] = useState<RoutePoint[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const longPressTimer = useRef<NodeJS.Timeout | null>(null);
  const longPressTriggered = useRef(false);
  const dragStartPos = useRef<{ x: number; y: number } | null>(null);
  const lastTapTime = useRef<number>(0);
  const lastTapIndex = useRef<number>(-1);

  // Convert screen coordinates to SVG viewBox coordinates — pixel-perfect
  const screenToField = useCallback((clientX: number, clientY: number): RoutePoint => {
    if (!svgRef.current) return { x: 0, y: 0 };
    const pt = svgRef.current.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = svgRef.current.getScreenCTM();
    if (!ctm) {
      const rect = svgRef.current.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * 100,
        y: ((clientY - rect.top) / rect.height) * 140,
      };
    }
    const svgPoint = pt.matrixTransform(ctm.inverse());
    return { x: svgPoint.x, y: svgPoint.y };
  }, []);

  // Drill equipment drag (tap without moving counts as a click)
  const startObjectDrag = useCallback((id: string, clientX: number, clientY: number) => {
    if (readonly) return;
    objDragStart.current = screenToField(clientX, clientY);
    objMoved.current = false;
    setDraggingObj(id);
  }, [readonly, screenToField]);

  const moveObject = useCallback((point: RoutePoint) => {
    if (draggingObj === null) return;
    const start = objDragStart.current;
    if (start && Math.hypot(point.x - start.x, point.y - start.y) > MIN_DRAG_DISTANCE) objMoved.current = true;
    if (objMoved.current) onObjectDrag?.(draggingObj, clampTo(point.x, 0, 100), clampTo(point.y, 0, 140));
  }, [draggingObj, onObjectDrag]);

  const endObjectDrag = useCallback((): boolean => {
    if (draggingObj === null) return false;
    if (!objMoved.current) onObjectClick?.(draggingObj);
    setDraggingObj(null);
    objDragStart.current = null;
    objMoved.current = false;
    return true;
  }, [draggingObj, onObjectClick]);

  // Clear long press timer
  const clearLongPress = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }, []);

  // Start long press detection
  const startLongPress = useCallback((index: number) => {
    longPressTriggered.current = false;
    longPressTimer.current = setTimeout(() => {
      longPressTriggered.current = true;
      triggerHaptic('heavy');
      onPositionLongPress?.(index);
    }, 400);
  }, [onPositionLongPress]);

  // Double-click/double-tap detection
  const checkDoubleClick = useCallback((index: number): boolean => {
    const now = Date.now();
    const isDouble = (now - lastTapTime.current < 400) && (lastTapIndex.current === index);
    lastTapTime.current = now;
    lastTapIndex.current = index;
    return isDouble;
  }, []);

  // ─── MOUSE HANDLERS ─────────────────────────────────
  const handleMouseDown = useCallback((e: React.MouseEvent, index?: number) => {
    if (readonly) return;
    if (isDrawingMode && index === undefined) {
      setIsDrawing(true);
      const point = screenToField(e.clientX, e.clientY);
      setDrawing([point]);
    } else if (index !== undefined && !isDrawingMode) {
      const point = screenToField(e.clientX, e.clientY);
      const target = findNearestPlayerIndex(positions, point) ?? index;
      dragStartPos.current = { x: point.x, y: point.y };
      setHasDragged(false);
      setDragging(target);
    }
  }, [readonly, isDrawingMode, screenToField, positions]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (readonly) return;
    if (draggingObj !== null) {
      moveObject(screenToField(e.clientX, e.clientY));
      return;
    }
    if (dragging !== null && onPositionDrag) {
      clearLongPress();
      const point = screenToField(e.clientX, e.clientY);
      // Check if moved enough to count as drag
      if (dragStartPos.current) {
        const dx = point.x - dragStartPos.current.x;
        const dy = point.y - dragStartPos.current.y;
        if (Math.sqrt(dx * dx + dy * dy) > MIN_DRAG_DISTANCE) {
          setHasDragged(true);
        }
      }
      const cx = Math.max(0, Math.min(100, point.x));
      const cy = Math.max(0, Math.min(140, point.y));
      onPositionDrag(dragging, cx, cy);
    } else if (isDrawing) {
      const point = screenToField(e.clientX, e.clientY);
      setDrawing(prev => [...prev, point]);
    }
  }, [readonly, dragging, draggingObj, moveObject, isDrawing, onPositionDrag, screenToField, clearLongPress]);

  const handleMouseUp = useCallback((e: React.MouseEvent, index?: number) => {
    clearLongPress();
    const objectEnded = endObjectDrag();
    const interacting = objectEnded || dragging !== null || isDrawing;
    if (!interacting && index === undefined && !readonly && onFieldTap) {
      onFieldTap(screenToField(e.clientX, e.clientY));
    }
    if (dragging !== null) {
      if (!hasDragged && index !== undefined) {
        // Act on the player picked at pointer-down (nearest), not on whichever
        // overlapping hit circle received the mouseup.
        if (checkDoubleClick(dragging)) {
          triggerHaptic('selection');
          onPositionDoubleClick?.(dragging);
        } else {
          onPositionClick?.(dragging);
        }
      }
      setDragging(null);
      setHasDragged(false);
      dragStartPos.current = null;
    }
    if (isDrawing && drawing.length > 1) {
      onDrawingAdd?.({
        id: crypto.randomUUID(),
        points: drawing,
        color: drawingColor,
        width: 3,
      });
      setDrawing([]);
      setIsDrawing(false);
    }
  }, [dragging, hasDragged, isDrawing, drawing, drawingColor, readonly, endObjectDrag, onFieldTap, screenToField, clearLongPress, checkDoubleClick, onPositionClick, onPositionDoubleClick, onDrawingAdd]);

  // ─── TOUCH HANDLERS ─────────────────────────────────
  // A second finger means pinch / two-finger pan (see useBoardZoom): drop any drag or
  // stroke started by the first finger and ignore the whole gesture until every finger lifts.
  const multiTouch = useRef(false);

  const handleTouchStart = useCallback((e: React.TouchEvent, index?: number) => {
    if (e.touches.length > 1) {
      multiTouch.current = true;
      clearLongPress();
      setDragging(null);
      setDraggingObj(null);
      objMoved.current = false;
      setHasDragged(false);
      setIsDrawing(false);
      setDrawing([]);
      dragStartPos.current = null;
      return;
    }
    if (readonly) return;
    multiTouch.current = false;
    e.preventDefault();
    const touch = e.touches[0];
    if (isDrawingMode && index === undefined) {
      setIsDrawing(true);
      const point = screenToField(touch.clientX, touch.clientY);
      setDrawing([point]);
    } else if (index !== undefined && !isDrawingMode) {
      const point = screenToField(touch.clientX, touch.clientY);
      const target = findNearestPlayerIndex(positions, point) ?? index;
      dragStartPos.current = { x: point.x, y: point.y };
      setHasDragged(false);
      setDragging(target);
      startLongPress(target);
      triggerHaptic('selection');
    }
  }, [readonly, isDrawingMode, screenToField, startLongPress, positions]);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (readonly || multiTouch.current || e.touches.length > 1) return;
    e.preventDefault();
    clearLongPress();
    const touch = e.touches[0];
    if (draggingObj !== null) {
      moveObject(screenToField(touch.clientX, touch.clientY));
      return;
    }
    if (dragging !== null && onPositionDrag) {
      const point = screenToField(touch.clientX, touch.clientY);
      if (dragStartPos.current) {
        const dx = point.x - dragStartPos.current.x;
        const dy = point.y - dragStartPos.current.y;
        if (Math.sqrt(dx * dx + dy * dy) > MIN_DRAG_DISTANCE) {
          setHasDragged(true);
        }
      }
      const cx = Math.max(0, Math.min(100, point.x));
      const cy = Math.max(0, Math.min(140, point.y));
      onPositionDrag(dragging, cx, cy);
    } else if (isDrawing) {
      const point = screenToField(touch.clientX, touch.clientY);
      setDrawing(prev => [...prev, point]);
    }
  }, [readonly, dragging, draggingObj, moveObject, isDrawing, onPositionDrag, screenToField, clearLongPress]);

  const handleTouchEnd = useCallback((e: React.TouchEvent, index?: number) => {
    clearLongPress();
    if (multiTouch.current) {
      // Fingers of a pinch lifting must not count as taps or drops.
      if (e.touches.length === 0) multiTouch.current = false;
      return;
    }
    const objectEnded = endObjectDrag();
    const interacting = objectEnded || dragging !== null || isDrawing;
    const lift = e.changedTouches && e.changedTouches[0];
    if (!interacting && index === undefined && !readonly && onFieldTap && lift) {
      onFieldTap(screenToField(lift.clientX, lift.clientY));
    }
    if (dragging !== null) {
      if (!hasDragged && !longPressTriggered.current && index !== undefined) {
        // Check for double-tap → open roster (nearest player picked at touch-start)
        if (checkDoubleClick(dragging)) {
          triggerHaptic('selection');
          onPositionDoubleClick?.(dragging);
        } else {
          onPositionClick?.(dragging);
        }
      }
      setDragging(null);
      setHasDragged(false);
      dragStartPos.current = null;
    }
    if (isDrawing && drawing.length > 1) {
      onDrawingAdd?.({
        id: crypto.randomUUID(),
        points: drawing,
        color: drawingColor,
        width: 3,
      });
      setDrawing([]);
      setIsDrawing(false);
    }
  }, [dragging, hasDragged, isDrawing, drawing, drawingColor, readonly, endObjectDrag, onFieldTap, screenToField, clearLongPress, checkDoubleClick, onPositionClick, onPositionDoubleClick, onDrawingAdd]);

  // Real player markers run the routes while an animation is in flight and rest
  // at the route ends after it finishes (until reset or until the play is edited).
  const ranFor = useRef<{ routes: PlayerRoute[]; positions: FieldPosition[] } | null>(null);
  const inFlight = animationProgress > 0 && animationProgress < 1;
  if (inFlight) ranFor.current = { routes, positions };
  else if (animationProgress <= 0) ranFor.current = null;
  const ended = animationProgress >= 1 && ranFor.current !== null
    && ranFor.current.routes === routes && ranFor.current.positions === positions;
  const markersActive = routeVisualization !== 'lines-arrows' && (inFlight || ended);

  // Shadow defense sits in theory spots until the play runs, then reacts to the live routes.
  const shadowFrame = shadowDefense && surface === 'football'
    ? computeShadowDefense({
        coverage: shadowDefense.coverage,
        positions,
        routes,
        progress: inFlight || ended ? animationProgress : 0,
        routeSpeeds,
      })
    : null;

  // Render animated route with player-specific progress - FOLLOW THE PATH
  const renderRoute = (route: PlayerRoute, index: number) => {
    if (route.route.length < 2) return null;

    // How far along its own route this player is: long routes take longer, the
    // play ends when the longest route finishes (see lib/routeAnimation).
    const effectiveProgress = routeFraction(animationProgress, route, routes, routeSpeeds);

    // Calculate the total path length for accurate animation
    let totalLength = 0;
    const segmentLengths: number[] = [];
    for (let i = 1; i < route.route.length; i++) {
      const dx = route.route[i].x - route.route[i-1].x;
      const dy = route.route[i].y - route.route[i-1].y;
      const segLen = Math.sqrt(dx * dx + dy * dy);
      segmentLengths.push(segLen);
      totalLength += segLen;
    }

    // Build the full path for the route line
    const fullPath = route.route
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
      .join(' ');

    // Calculate current position along the path based on progress
    const targetDistance = totalLength * effectiveProgress;
    let currentDistance = 0;
    let currentX = route.route[0].x;
    let currentY = route.route[0].y;
    let visiblePoints = 1;

    for (let i = 0; i < segmentLengths.length; i++) {
      if (currentDistance + segmentLengths[i] >= targetDistance) {
        // Interpolate position within this segment
        const remainingDist = targetDistance - currentDistance;
        const t = segmentLengths[i] > 0 ? remainingDist / segmentLengths[i] : 0;
        currentX = route.route[i].x + t * (route.route[i+1].x - route.route[i].x);
        currentY = route.route[i].y + t * (route.route[i+1].y - route.route[i].y);
        visiblePoints = i + 2;
        break;
      }
      currentDistance += segmentLengths[i];
      visiblePoints = i + 2;
      if (i === segmentLengths.length - 1) {
        currentX = route.route[route.route.length - 1].x;
        currentY = route.route[route.route.length - 1].y;
      }
    }

    // Build animated path up to current position
    const animatedPath = route.route
      .slice(0, visiblePoints)
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
      .join(' ');

    // Find matching position for this route's player to get jersey/name
    const matchingPosition = positions.find(p => p.position === route.player);

    // Determine what to show based on visualization mode
    const showLines = routeVisualization === 'lines-arrows' || routeVisualization === 'lines-icons' || routeVisualization === 'full';
    const showArrows = routeVisualization === 'lines-arrows' || routeVisualization === 'full';
    const showMovingIcons = routeVisualization === 'lines-icons' || routeVisualization === 'icons-only' || routeVisualization === 'full';

    return (
      <g key={`route-${index}`}>
        {/* Ghost path - shows full route faintly */}
        {showLines && (
          <path
            d={fullPath}
            fill="none"
            stroke={route.color}
            strokeWidth={1.5 * lineScale}
            strokeDasharray="3,3"
            opacity="0.2"
          />
        )}
        
        {/* Animated route line */}
        {showLines && (
          <path
            d={animatedPath}
            fill="none"
            stroke={route.color}
            strokeWidth={2.5 * lineScale}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={route.dashed ? `${0.4 * lineScale},${5 * lineScale}` : undefined}
            className="transition-all duration-75"
          />
        )}
        
        {/* Arrow at end point */}
        {showArrows && (
          <>
            {/* Arrowhead */}
            <polygon
              points={`${route.route[route.route.length - 1].x},${route.route[route.route.length - 1].y - 3} 
                       ${route.route[route.route.length - 1].x - 2},${route.route[route.route.length - 1].y + 1} 
                       ${route.route[route.route.length - 1].x + 2},${route.route[route.route.length - 1].y + 1}`}
              fill={route.color}
              opacity={effectiveProgress >= 1 ? 1 : 0.3}
              transform={`rotate(${getRouteEndAngle(route)}, ${route.route[route.route.length - 1].x}, ${route.route[route.route.length - 1].y})`}
            />
          </>
        )}
        
        {/* Moving player icon along path */}
        {showMovingIcons && effectiveProgress > 0 && effectiveProgress < 1
          && !(markersActive && positions.some(p => p.position === route.player)) && (
          <g transform={`translate(${currentX}, ${currentY})`}>
            {/* Player circle */}
            <circle
              r="4"
              fill={route.color}
              stroke="#FFF"
              strokeWidth="1"
            />
            {/* Jersey number or position */}
            <text
              textAnchor="middle"
              dy="1.2"
              fill="#FFF"
              fontSize="2.5"
              fontWeight="bold"
            >
              {matchingPosition?.jerseyNumber || positionLabel(route.player)}
            </text>
          </g>
        )}
        
        {/* Static end position marker (when animation complete) */}
        {showArrows && effectiveProgress >= 1 && (
          <circle
            cx={route.route[route.route.length - 1].x}
            cy={route.route[route.route.length - 1].y}
            r="2"
            fill={route.color}
          />
        )}
      </g>
    );
  };

  // Calculate angle of route end for arrow rotation
  const getRouteEndAngle = (route: PlayerRoute): number => {
    if (route.route.length < 2) return 0;
    const last = route.route[route.route.length - 1];
    const prev = route.route[route.route.length - 2];
    const angle = Math.atan2(last.y - prev.y, last.x - prev.x) * (180 / Math.PI) + 90;
    return angle;
  };

  // Render exchange visualization (handoff, pass, etc.)
  const renderExchanges = () => {
    if (!showExchanges || exchanges.length === 0) return null;

    return exchanges.map((exchange, idx) => {
      // Only show if animation has reached this timing
      if (animationProgress < exchange.timing) return null;

      const fromPos = positions.find(p => p.position === exchange.fromPositionId);
      const toPos = positions.find(p => p.position === exchange.toPositionId);
      if (!fromPos || !toPos) return null;

      const config = EXCHANGE_CONFIGS[exchange.type];
      const midX = (fromPos.x + toPos.x) / 2;
      const midY = (fromPos.y + toPos.y) / 2;

      // Draw exchange indicator
      return (
        <g key={`exchange-${idx}`}>
          {/* Dashed line between players */}
          <line
            x1={fromPos.x}
            y1={fromPos.y}
            x2={toPos.x}
            y2={toPos.y}
            stroke="#FFD700"
            strokeWidth="1.5"
            strokeDasharray="4,2"
            opacity="0.6"
          />
          {/* Exchange type indicator */}
          <g transform={`translate(${midX}, ${midY})`}>
            <circle r="5" fill="#FFD700" stroke="#000" strokeWidth="0.5" />
            <text
              textAnchor="middle"
              dy="1.2"
              fontSize="4"
            >
              {config.icon}
            </text>
          </g>
          {/* Exchange type label */}
          <text
            x={midX}
            y={midY + 8}
            textAnchor="middle"
            fill="#FFD700"
            fontSize="2.5"
            fontWeight="bold"
          >
            {exchange.type.toUpperCase()}
          </text>
        </g>
      );
    });
  };

  // Render defensive scheme overlay
  const renderDefensiveScheme = () => {
    if (!defensiveScheme || !showDefense) return null;

    return (
      <g className="defense-overlay">
        {defensiveScheme.positions.map((defPos, index) => {
          // Calculate defender speed based on opponent team
          const defenderSpeed = opponentTeam 
            ? calculateOpponentSpeed(opponentTeam, defPos.position)
            : 7;
          
          // Color based on coverage type
          const defenseColor = defensiveScheme.coverageType === 'man' 
            ? '#FF4444' 
            : defensiveScheme.coverageType === 'zone' 
            ? '#4444FF' 
            : '#AA44AA';

          return (
            <g
              key={`def-${index}`}
              transform={`translate(${defPos.x}, ${defPos.y})`}
              className="opacity-70"
            >
              {/* Defender circle */}
              <circle
                r="4"
                fill={defenseColor}
                stroke="#000"
                strokeWidth="0.5"
              />
              {/* Position label */}
              <text
                textAnchor="middle"
                dy="1"
                fill="#FFF"
                fontSize="2.5"
                fontWeight="bold"
                style={{ pointerEvents: 'none' }}
              >
                {defPos.position.replace(/[0-9]/g, '')}
              </text>
              {/* Speed indicator */}
              <text
                textAnchor="middle"
                dy="8"
                fill="#FFF"
                fontSize="2"
                opacity="0.8"
                style={{ pointerEvents: 'none' }}
              >
                S:{defenderSpeed}
              </text>
              {/* Assignment label */}
              {defPos.assignment && (
                <text
                  textAnchor="middle"
                  dy="-6"
                  fill={defenseColor}
                  fontSize="1.8"
                  fontWeight="bold"
                  style={{ pointerEvents: 'none' }}
                >
                  {defPos.assignment.slice(0, 8)}
                </text>
              )}
            </g>
          );
        })}
      </g>
    );
  };

  // Render drawing path
  const renderDrawing = (path: DrawingPath) => {
    if (path.points.length < 2) return null;

    const pathData = path.points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
      .join(' ');

    return (
      <path
        key={path.id}
        d={pathData}
        fill="none"
        stroke={path.color}
        strokeWidth={path.width}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    );
  };

  // Current drawing being made
  const renderCurrentDrawing = () => {
    if (drawing.length < 2) return null;

    const pathData = drawing
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
      .join(' ');

    return (
      <path
        d={pathData}
        fill="none"
        stroke={drawingColor}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={0.8}
      />
    );
  };

  const renderPlayerBody = (pos: FieldPosition, color: string, isSelected: boolean) => (
    <g transform={markerScale !== 1 ? `scale(${markerScale})` : undefined}>
              {/* Position circle - larger for visibility */}
              <circle
                r="6"
                fill={color}
                stroke={isSelected ? '#FFFFFF' : '#000000'}
                strokeWidth={isSelected ? 2 : 0.8}
              />
              
              {/* Jersey number in circle (if assigned) or position label */}
              <text
                textAnchor="middle"
                dy="2"
                fill={needsDarkText(pos.position) ? '#000' : '#FFF'}
                fontSize={pos.jerseyNumber ? '4.5' : '3.5'}
                fontWeight="bold"
                style={{ pointerEvents: 'none' }}
              >
                {pos.jerseyNumber ? `${pos.jerseyNumber}` : positionLabel(pos.position)}
              </text>

              {/* Position label above (when player is assigned) */}
              {pos.playerName && (
                <text
                  textAnchor="middle"
                  dy="-9"
                  fill={color}
                  fontSize="3"
                  fontWeight="bold"
                  style={{ pointerEvents: 'none' }}
                >
                  {pos.position}
                </text>
              )}

              {/* Player name below - BIGGER and more visible */}
              {pos.playerName && (
                <g>
                  {/* Background for readability */}
                  <rect
                    x="-14"
                    y="7"
                    width="28"
                    height="6"
                    rx="1.5"
                    fill="rgba(0,0,0,0.7)"
                    style={{ pointerEvents: 'none' }}
                  />
                  <text
                    textAnchor="middle"
                    dy="11.5"
                    fill="white"
                    fontSize="3.5"
                    fontWeight="600"
                    style={{ pointerEvents: 'none' }}
                  >
                    {pos.playerName.split(' ')[0]}
                  </text>
                </g>
              )}

              {/* Position label for unassigned players */}
              {!pos.playerName && (
                <text
                  textAnchor="middle"
                  dy="11"
                  fill="white"
                  fontSize="2.5"
                  opacity="0.7"
                  style={{ pointerEvents: 'none' }}
                >
                  {pos.position}
                </text>
              )}
    </g>
  );

  return (
    <div
      data-surface={surface}
      style={SURFACE_BACKGROUND[surface] ? { backgroundColor: SURFACE_BACKGROUND[surface] } : undefined}
      className="relative w-auto h-full aspect-[10/14] mx-auto bg-emerald-800 rounded-lg overflow-hidden border-4 border-foreground shadow-xl"
    >
      <svg
        ref={svgRef}
        viewBox={viewBox}
        className={cn(
          "w-full h-full touch-none", // touch-none for better touch handling
          isDrawingMode && "cursor-crosshair",
          !readonly && !isDrawingMode && "cursor-grab"
        )}
        onMouseDown={(e) => handleMouseDown(e)}
        onMouseMove={handleMouseMove}
        onMouseUp={(e) => handleMouseUp(e)}
        onMouseLeave={() => { clearLongPress(); setDragging(null); setDraggingObj(null); objMoved.current = false; setHasDragged(false); dragStartPos.current = null; }}
        onTouchStart={(e) => handleTouchStart(e)}
        onTouchMove={handleTouchMove}
        onTouchEnd={(e) => handleTouchEnd(e)}
      >
        {/* Playing surface */}
        <SurfaceArt surface={surface} showRushLine={showRushLine} />

        {/* Defensive Scheme Overlay */}
        {renderDefensiveScheme()}

        {/* Shadow defense (under everything the coach draws) */}
        {shadowFrame && <ShadowDefenseLayer frame={shadowFrame} />}

        {/* Measuring grid (yards) */}
        {gridOverlay && gridOverlay.stepYards > 0 && (
          <g data-testid="grid-overlay" pointerEvents="none" opacity={gridOverlay.opacity ?? 0.55}>
            {Array.from({ length: Math.floor(50 / gridOverlay.stepYards) + 1 }, (_, i) => i * gridOverlay.stepYards * 2).map((x) => (
              <line key={`gx-${x}`} x1={x} y1={0} x2={x} y2={140} stroke="#FFFFFF" strokeWidth={0.25} strokeDasharray="1,1.5" />
            ))}
            {Array.from({ length: Math.floor(70 / gridOverlay.stepYards) + 1 }, (_, i) => i * gridOverlay.stepYards * 2).map((y) => (
              <g key={`gy-${y}`}>
                <line x1={0} y1={140 - y} x2={100} y2={140 - y} stroke="#FFFFFF" strokeWidth={0.25} strokeDasharray="1,1.5" />
                {gridOverlay.labels && y > 0 && (
                  <text x={1.2} y={140 - y - 0.8} fill="#FFFFFF" fontSize={2.6} fontWeight="bold">{y / 2}</text>
                )}
              </g>
            ))}
          </g>
        )}

        {/* Saved drawings */}
        {drawings.map(renderDrawing)}

        {/* Current drawing */}
        {renderCurrentDrawing()}

        {/* Drill equipment */}
        {objects.map((obj) => (
          <g
            key={obj.id}
            data-testid={`obj-${obj.id}`}
            data-object-type={obj.type}
            transform={`translate(${obj.x}, ${obj.y})`}
            className={cn(!readonly && 'cursor-grab active:cursor-grabbing')}
            onMouseDown={(e) => { e.stopPropagation(); startObjectDrag(obj.id, e.clientX, e.clientY); }}
            onMouseUp={(e) => { e.stopPropagation(); endObjectDrag(); }}
            onTouchStart={(e) => { e.stopPropagation(); const t = e.touches[0]; startObjectDrag(obj.id, t.clientX, t.clientY); }}
            onTouchEnd={(e) => { e.stopPropagation(); endObjectDrag(); }}
          >
            <circle r="7" fill="transparent" />
            <EquipmentSymbol obj={obj} selected={selectedObjectId === obj.id} />
          </g>
        ))}

        {/* Routes — rendered ONCE */}
        {routes.map(renderRoute)}

        {/* Exchange visualizations */}
        {renderExchanges()}

        {/* Player positions - LARGER hit areas for touch */}
        {positions.map((pos, index) => {
          const color = positionColor(pos.position);
          const isSelected = selectedPosition === index;
          const isDraggingThis = dragging === index;
          const ghost = markersActive && routes.some(r => r.player === pos.position && r.route.length >= 2);

          return (
            <g
              key={`pos-${index}`}
              data-testid={`player-${index}`}
              data-position={pos.position}
              transform={`translate(${pos.x}, ${pos.y})`}
              onMouseDown={(e) => {
                e.stopPropagation();
                handleMouseDown(e, index);
              }}
              onMouseUp={(e) => {
                e.stopPropagation();
                handleMouseUp(e, index);
              }}
              onTouchStart={(e) => {
                e.stopPropagation();
                handleTouchStart(e, index);
              }}
              onTouchEnd={(e) => {
                e.stopPropagation();
                handleTouchEnd(e, index);
              }}
              className={cn(
                // NO transitions — they cause flicker on every re-render
                !readonly && !isDrawingMode && "cursor-grab active:cursor-grabbing"
              )}
            >
              {/* LARGER invisible hit area for easier touch */}
              <circle 
                r={PLAYER_HIT_RADIUS}
                fill="transparent" 
                className="pointer-events-auto"
              />
              
              {/* Glow effect for selected */}
              {isSelected && (
                <circle r="10" fill={color} opacity="0.3" />
              )}

              {/* Drag indicator ring */}
              {isDraggingThis && (
                <circle 
                  r="8" 
                  fill="none" 
                  stroke="white" 
                  strokeWidth="1" 
                  strokeDasharray="2,2"
                  className="animate-spin"
                  style={{ animationDuration: '3s' }}
                />
              )}
              
              {/* Ghost of the start spot while the real marker runs the route */}
              <g opacity={ghost ? 0.3 : 1}>
                {renderPlayerBody(pos, color, isSelected)}
              </g>
            </g>
          );
        })}

        {/* Real player markers running their routes (same look as the static player) */}
        {markersActive && positions.map((pos, index) => {
          const route = routes.find(r => r.player === pos.position && r.route.length >= 2);
          if (!route) return null;
          const frac = routeFraction(animationProgress, route, routes, routeSpeeds);
          const at = pointAlongRoute(route.route, frac);
          return (
            <g
              key={`mover-${index}`}
              data-testid={`mover-${pos.position}`}
              transform={`translate(${at.x}, ${at.y})`}
              style={{ pointerEvents: 'none' }}
            >
              {renderPlayerBody(pos, positionColor(pos.position), false)}
            </g>
          );
        })}
        {/* Shadow defense rings, on top so shadowing defenders are never hidden by the offense */}
        {shadowFrame && <ShadowDefenseLayer frame={shadowFrame} part="over" />}
      </svg>

      {/* Touch instruction overlay - shows briefly */}
      {!readonly && positions.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="bg-black/60 text-white px-4 py-2 rounded-lg text-center">
            <p className="text-sm font-medium">Tap & drag players on the field</p>
            <p className="text-xs text-muted-foreground">Double-tap to assign a player</p>
          </div>
        </div>
      )}
    </div>
  );
});
