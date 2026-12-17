import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { usePlayers } from '@/hooks/usePlayers';
import { useFormations, usePlays, usePlaybookMutations } from '@/hooks/usePlaybook';
import { usePlayerGameStatus } from '@/hooks/usePlayerGameStatus';
import { useIsMobile } from '@/hooks/use-mobile';
import { useDeviceType } from '@/hooks/useDeviceType';
import { useLandscapePhone } from '@/hooks/useLandscapePhone';
import { Header } from '@/components/Header';
import { FootballField } from '@/components/whiteboard/FootballField';
import { ZoomableField } from '@/components/whiteboard/ZoomableField';
import { PlayerAssignment } from '@/components/whiteboard/PlayerAssignment';
import { QuickRulesDrawer } from '@/components/rules/QuickRulesDrawer';
import { GameDayWhiteboard } from '@/components/whiteboard/GameDayWhiteboard';
import { MobileWhiteboard } from '@/components/whiteboard/MobileWhiteboard';
import { CoachHelperButton } from '@/components/whiteboard/CoachHelperButton';
import { PinnedPlaysStrip } from '@/components/whiteboard/PinnedPlaysStrip';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { FieldPosition, PlayerRoute, PlayType, Formation, Play, DrawingPath } from '@/types/playbook';
import { PlayerAnimationSpeed, calculateAnimationMultiplier } from '@/types/whiteboard';
import { RouteTemplate, translateRoute } from '@/data/routeLibrary';
import { useVisibleRoutes, useVisiblePresetFormations } from '@/hooks/useVisibleContent';
import {
  BookOpen, Layers, Users, Play as PlayIcon, Pause, RotateCcw, Save,
  Trash2, Undo2, Redo2, Move, Route, Pencil, Zap, Swords, Shield,
  ChevronLeft, ChevronRight, Repeat, Gamepad2, ClipboardList, AlignVerticalSpaceAround, ArrowLeft
} from 'lucide-react';
import { toast } from 'sonner';
import { Navigate, Link, useSearchParams } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { PRESET_FORMATIONS, PresetFormation } from '@/lib/presetFormations';
import { animationDurationMs, routeSpeedsByPosition } from '@/lib/routeAnimation';
import { isDemoMode } from '@/lib/demoTeam';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DrillsBoard } from '@/components/whiteboard/DrillsBoard';
import { WhiteboardViewToggle, type ViewMode } from '@/components/whiteboard/WhiteboardViewToggle';
import { SurfaceSelector } from '@/components/whiteboard/SurfaceSelector';
import { ShadowDefenseControls } from '@/components/whiteboard/DefensiveOverlay';
import { useCurrentTeam } from '@/hooks/useTeams';
import { RuleReminders } from '@/components/leagues/RuleReminders';
import { inferZone } from '@/lib/leagues/zone';
import { useSurface } from '@/hooks/useSurface';
import { useShadowDefense } from '@/hooks/useShadowDefense';
import { SURFACES, formationForSurfaceSwitch, positionsFitSurface, spawnPoint, surfaceFormations, surfacePalette, type SurfaceId } from '@/lib/surfaces';

type WhiteboardMode = 'position' | 'route' | 'draw' | 'animate';

const DRAWING_COLORS = ['#FF1493', '#00D4FF', '#39FF14', '#FFD700', '#FF4444', '#FFFFFF'];

export interface EmbeddedWhiteboard {
  /** The play to open on the board. */
  playId: string | null;
}

/**
 * The whiteboard. As a page it has the app header and reads the play from the address. `embedded` shows the
 * same tool inside another screen (live Game Day opens it over the game, which keeps running underneath):
 * no app header, and the play comes from the caller. The way back belongs to the screen that shows it (it must
 * be there in every mode of the board and with the phone on its side), so none is drawn here.
 */
export default function Whiteboard({ embedded }: { embedded?: EmbeddedWhiteboard } = {}) {
  const { routes: visibleRoutes } = useVisibleRoutes();
  const visiblePresets = useVisiblePresetFormations();
  const { user, isCoach, isLoading: authLoading } = useAuth();
  const [viewMode, setViewMode] = useState<ViewMode>('gameday');
  const [searchParams] = useSearchParams();
  /** Opened from live Game Day: show the way back to the game. */
  const fromGameDay = !embedded && searchParams.get('from') === 'gameday';
  /** Full height of the page, or of the screen it is shown inside. */
  const rootHeight = embedded ? 'h-full' : 'h-screen';
  const { players } = usePlayers();
  const { data: formations = [] } = useFormations();
  const { data: plays = [] } = usePlays();
  const { createFormation, createPlay } = usePlaybookMutations();
  const { data: playerStatuses = [] } = usePlayerGameStatus();
  const isMobile = useIsMobile();
  const deviceType = useDeviceType();
  const landscapePhone = useLandscapePhone();
  const { currentTeam } = useCurrentTeam();
  const { surface, setSurface, teamDefault } = useSurface(currentTeam?.sport, currentTeam?.id ?? 'default');
  const shadow = useShadowDefense();

  // Field state
  const [playType, setPlayType] = useState<PlayType>('offense');
  const [positions, setPositions] = useState<FieldPosition[]>([]);
  const [routes, setRoutes] = useState<PlayerRoute[]>([]);
  const [drawings, setDrawings] = useState<DrawingPath[]>([]);

  // Undo/Redo stacks
  const undoStackRef = useRef<{ positions: FieldPosition[]; routes: PlayerRoute[]; drawings: DrawingPath[] }[]>([]);
  const redoStackRef = useRef<{ positions: FieldPosition[]; routes: PlayerRoute[]; drawings: DrawingPath[] }[]>([]);
  const [stackVersion, setStackVersion] = useState(0);

  const pushUndo = useCallback(() => {
    undoStackRef.current = [...undoStackRef.current.slice(-49), {
      positions: [...positions],
      routes: [...routes],
      drawings: [...drawings],
    }];
    redoStackRef.current = [];
    setStackVersion(v => v + 1);
  }, [positions, routes, drawings]);

  // Drawing state
  const [drawingColor, setDrawingColor] = useState('#FF1493');

  // Animation state
  const [isAnimating, setIsAnimating] = useState(false);
  const [animationProgress, setAnimationProgress] = useState(1);
  const [animationSpeed, setAnimationSpeed] = useState(1);
  const [playerProgress, setPlayerProgress] = useState<Record<string, number>>({});
  const [animationLoop, setAnimationLoop] = useState(false);
  const animationRef = useRef<number>();

  // UI state
  const [workflowMode, setWorkflowMode] = useState<WhiteboardMode>('position');
  const [selectedPositionIndex, setSelectedPositionIndex] = useState<number>();
  const [showPlayerAssignment, setShowPlayerAssignment] = useState(false);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [showPlaybook, setShowPlaybook] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [selectedRoute, setSelectedRoute] = useState<RouteTemplate | null>(null);

  const isDrawingMode = workflowMode === 'draw';

  // Calculate player animation speeds
  const playerAnimationSpeeds: PlayerAnimationSpeed[] = useMemo(() => {
    return positions
      .filter(pos => pos.playerId)
      .map(pos => {
        const player = players.find(p => p.id === pos.playerId);
        const status = playerStatuses.find(s => s.playerId === pos.playerId);
        const baseSpeed = player?.attributes?.speed || 5;
        const healthStatus = (status?.status as any) || 'healthy';
        const animationMultiplier = calculateAnimationMultiplier(baseSpeed, healthStatus);
        
        return {
          playerId: pos.playerId!,
          playerName: pos.playerName || player?.name || 'Unknown',
          baseSpeed,
          effectiveSpeed: baseSpeed * (status?.discountFactor || 1.0),
          animationMultiplier,
          status: healthStatus,
        };
      });
  }, [positions, players, playerStatuses]);

  // Ground speed factor per route (position name); long routes take longer.
  const routeSpeeds = useMemo(
    () => routeSpeedsByPosition(positions, playerAnimationSpeeds),
    [positions, playerAnimationSpeeds],
  );

  // Animation loop
  useEffect(() => {
    if (isAnimating) {
      const startTime = Date.now();
      const duration = animationDurationMs(routes, animationSpeed, routeSpeeds);

      const animate = () => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);
        setAnimationProgress(progress);

        if (playerAnimationSpeeds.length > 0) {
          const newPlayerProgress: Record<string, number> = {};
          playerAnimationSpeeds.forEach(ps => {
            newPlayerProgress[ps.playerId] = Math.min(1, progress * ps.animationMultiplier);
          });
          setPlayerProgress(newPlayerProgress);
        }

        if (progress < 1) {
          animationRef.current = requestAnimationFrame(animate);
        } else {
          setIsAnimating(false);
          if (animationLoop) {
            setTimeout(() => {
              setAnimationProgress(0);
              setPlayerProgress({});
              setIsAnimating(true);
            }, 500);
          }
        }
      };

      animationRef.current = requestAnimationFrame(animate);
      return () => {
        if (animationRef.current) cancelAnimationFrame(animationRef.current);
      };
    }
  }, [isAnimating, animationSpeed, playerAnimationSpeeds, animationLoop, routes, routeSpeeds]);

  // Handlers
  const handlePositionDrag = useCallback((index: number, x: number, y: number) => {
    setPositions(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], x, y };
      return updated;
    });
  }, []);

  const handleAddPosition = useCallback((position: string) => {
    const existingIndex = positions.findIndex(p => p.position === position);
    if (existingIndex >= 0) {
      toast.error(`${position} already on field`);
      return;
    }
    pushUndo();
    const newPos: FieldPosition = surface === 'football'
      ? { position, x: 50, y: playType === 'offense' ? 95 : 55 }
      : { position, ...spawnPoint(surface, playType, positions.length) };
    setPositions(prev => [...prev, newPos]);
  }, [positions, playType, surface, pushUndo]);

  // Keep the board when every position exists on the new surface, otherwise load its first preset.
  const handleSurfaceChange = useCallback((next: SurfaceId) => {
    if (next === surface) return;
    setSurface(next);
    const loaded = formationForSurfaceSwitch(positions, next, playType);
    if (loaded) {
      pushUndo();
      setPositions(loaded);
      setRoutes([]);
      setAnimationProgress(1);
      setPlayerProgress({});
      setSelectedRoute(null);
    }
    toast.success(SURFACES[next].label);
  }, [surface, setSurface, positions, playType, pushUndo]);

  // Handle position click - for selecting/applying routes
  const handlePositionClick = useCallback((index: number) => {
    setSelectedPositionIndex(index);
    
    // If a route is selected, apply it to this position
    if (selectedRoute) {
      const pos = positions[index];
      const flipX = pos.x > 50;
      const routePoints = translateRoute(selectedRoute, pos.x, pos.y, flipX);
      
      const newRoute: PlayerRoute = {
        player: pos.position,
        route: routePoints,
        color: selectedRoute.color,
      };
      
      setRoutes(prev => {
        const filtered = prev.filter(r => r.player !== pos.position);
        return [...filtered, newRoute];
      });
      
      toast.success(`${selectedRoute.name} → ${pos.position}`);
      setSelectedRoute(null);
      return;
    }
  }, [positions, selectedRoute]);

  // Handle double-click/double-tap on position - opens player assignment
  const handlePositionDoubleClick = useCallback((index: number) => {
    setSelectedPositionIndex(index);
    setShowPlayerAssignment(true);
  }, []);

  // Handle long press on position - also opens player assignment
  const handlePositionLongPress = useCallback((index: number) => {
    setSelectedPositionIndex(index);
    setShowPlayerAssignment(true);
  }, []);

  const handleDrawingAdd = useCallback((path: DrawingPath) => {
    setDrawings(prev => [...prev, path]);
  }, []);

  const handleUndo = useCallback(() => {
    if (undoStackRef.current.length === 0) return;
    const prev = undoStackRef.current.pop()!;
    redoStackRef.current.push({ positions: [...positions], routes: [...routes], drawings: [...drawings] });
    setPositions(prev.positions);
    setRoutes(prev.routes);
    setDrawings(prev.drawings);
    setStackVersion(v => v + 1);
    toast.info('Undone');
  }, [positions, routes, drawings]);

  const handleRedo = useCallback(() => {
    if (redoStackRef.current.length === 0) return;
    const next = redoStackRef.current.pop()!;
    undoStackRef.current.push({ positions: [...positions], routes: [...routes], drawings: [...drawings] });
    setPositions(next.positions);
    setRoutes(next.routes);
    setDrawings(next.drawings);
    setStackVersion(v => v + 1);
    toast.info('Redone');
  }, [positions, routes, drawings]);

  const clearField = useCallback(() => {
    if (positions.length > 0) pushUndo();
    setPositions([]);
    setRoutes([]);
    setDrawings([]);
    setAnimationProgress(1);
    setPlayerProgress({});
    toast.info('Field cleared');
  }, [positions, pushUndo]);

  const handlePlayPause = useCallback(() => {
    if (isAnimating) {
      setIsAnimating(false);
    } else {
      if (animationProgress >= 1) {
        setAnimationProgress(0);
        setPlayerProgress({});
      }
      setIsAnimating(true);
    }
  }, [isAnimating, animationProgress]);

  const handleAnimationReset = useCallback(() => {
    setIsAnimating(false);
    setAnimationProgress(0);
    setPlayerProgress({});
  }, []);

  const handlePlayerAssign = useCallback((playerId: string, playerName: string, jerseyNumber: number) => {
    if (selectedPositionIndex === undefined) return;
    setPositions(prev => {
      const updated = [...prev];
      updated[selectedPositionIndex] = {
        ...updated[selectedPositionIndex],
        playerId: playerId || undefined,
        playerName: playerName || undefined,
        jerseyNumber: jerseyNumber || undefined,
      };
      return updated;
    });
    setShowPlayerAssignment(false);
  }, [selectedPositionIndex]);

  const handleFormationSelect = useCallback((formation: Formation) => {
    if (!positionsFitSurface(formation.positions, surface)) setSurface('football');
    setPositions(formation.positions.map(p => ({ ...p })));
    setRoutes([]);
    setAnimationProgress(1);
    setShowPlaybook(false);
    toast.success(`Loaded: ${formation.name}`);
  }, [surface, setSurface]);

  const handlePlaySelect = useCallback((play: Play) => {
    if (!positionsFitSurface(play.routes.map(r => ({ position: r.player })), surface)) setSurface('football');
    // A saved play brings its own formation when the field is empty (always in demo mode).
    const own = play.formation_id ? formations.find(f => f.id === play.formation_id) : undefined;
    if (own && (positions.length === 0 || isDemoMode())) {
      setPositions(own.positions.map(p => ({ ...p })));
    }
    setRoutes(play.routes.map(r => ({ ...r })));
    setAnimationProgress(0);
    setShowPlaybook(false);
    toast.success(`Loaded: ${play.name}`);
  }, [formations, positions.length, surface, setSurface]);

  const handleSave = useCallback(() => {
    if (!saveName.trim()) {
      toast.error('Please enter a name');
      return;
    }
    if (routes.length > 0) {
      createPlay.mutate({
        name: saveName,
        play_type: playType,
        category: 'custom',
        routes,
        is_preset: false,
      });
    } else {
      createFormation.mutate({
        name: saveName,
        play_type: playType,
        positions,
        is_preset: false,
      });
    }
    setShowSaveDialog(false);
    setSaveName('');
    toast.success('Saved!');
  }, [saveName, routes, positions, playType, createPlay, createFormation]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isCoach) {
    return <Navigate to="/" replace />;
  }

  // Drills: practice drill board with a seeded library
  if (viewMode === 'drills') {
    return (
      <div className={cn(rootHeight, 'bg-background flex flex-col overflow-hidden')}>
        {!embedded && <Header />}
        <div className="shrink-0 px-2 py-1.5 flex items-center gap-2 border-b bg-card">
          <WhiteboardViewToggle value={viewMode} onChange={setViewMode} compact={deviceType === 'phone'} />
          <Link to="/gameplan">
            <Button variant="ghost" size="sm" className="gap-1 text-xs h-8">
              <ClipboardList className="w-3.5 h-3.5" />
              Plans
            </Button>
          </Link>
        </div>
        <DrillsBoard sport={currentTeam?.sport} />
      </div>
    );
  }

  // Game Day Mode - Simplified interface for in-game use
  if (viewMode === 'gameday') {
    return (
      <div className={cn(rootHeight, 'bg-background flex flex-col overflow-hidden')}>
        {!embedded && <Header />}
        {/* A phone turned sideways moves this row into the board's side rail so the field gets the full height. */}
        {!landscapePhone && (
        <div className="shrink-0 px-2 sm:px-4 py-2 flex items-center gap-2 border-b">
          {fromGameDay && (
            <Link to="/gameday" data-testid="back-to-game">
              <Button size="sm" className="h-11 gap-1 px-2 text-xs sm:px-3">
                <ArrowLeft className="w-3.5 h-3.5" />
                {deviceType === 'phone' ? 'Game' : 'Back to the game'}
              </Button>
            </Link>
          )}
          <WhiteboardViewToggle value={viewMode} onChange={setViewMode} compact={deviceType === 'phone'} />
          <Link to="/gameplan">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs px-2 sm:px-3">
              <ClipboardList className="w-3.5 h-3.5" />
              {deviceType === 'phone' ? 'Plans' : 'Game Plans'}
            </Button>
          </Link>
          <Badge variant="outline" className="ml-auto text-xs hidden sm:inline-flex">
            {plays.filter(p => p.play_type === 'offense').length} plays loaded
          </Badge>
        </div>
        )}
        {/* League rule reminders for play calling (no-run zone, QB run, mercy rule) */}
        <RuleReminders
          className="mx-2 mt-1 shrink-0 sm:mx-4"
          context={{ surface: 'whiteboard', side: 'offense', zone: inferZone(positions, 'offense') }}
        />
        <div className="flex-1 min-h-0">
          <GameDayWhiteboard
            railHeader={landscapePhone ? (
              <div className="flex flex-wrap items-center gap-1.5 border-b p-2">
                <WhiteboardViewToggle value={viewMode} onChange={setViewMode} compact />
                <Link to="/gameplan">
                  <Button variant="outline" size="sm" className="h-11 gap-1.5 px-3 text-xs">
                    <ClipboardList className="w-3.5 h-3.5" />
                    Plans
                  </Button>
                </Link>
              </div>
            ) : undefined}
            linkPlayId={embedded ? embedded.playId : searchParams.get('play')}
            linkPlanId={embedded ? null : searchParams.get('gameplan')}
            initialPositions={positions}
            initialRoutes={routes}
            initialDrawings={drawings}
            onStateChange={(state) => {
              setPositions(state.positions);
              setRoutes(state.routes);
              setDrawings(state.drawings);
            }}
          />
        </div>
        <CoachHelperButton />
      </div>
    );
  }

  // Tablet Design Mode - Larger field, optimized controls
  // Phone Design Mode - Use dedicated mobile-optimized component
  if ((isMobile || deviceType === 'tablet') && viewMode === 'design') {
    return (
      <div className={cn(rootHeight, 'bg-background flex flex-col overflow-hidden')}>
        {!embedded && <Header />}
        <div className="shrink-0 px-2 py-1.5 flex items-center gap-2 border-b bg-card">
          <WhiteboardViewToggle value={viewMode} onChange={setViewMode} compact={deviceType === 'phone'} />
          <Link to="/gameplan">
            <Button variant="ghost" size="sm" className="gap-1 text-xs h-8">
              <ClipboardList className="w-3.5 h-3.5" />
              Plans
            </Button>
          </Link>
        </div>
        <RuleReminders
          className="mx-2 mt-1 shrink-0"
          context={{ surface: 'whiteboard', side: playType, zone: inferZone(positions, playType) }}
        />
        {/* Pinned plays strip */}
        <div className="shrink-0 px-2 pt-1">
          <PinnedPlaysStrip
            compact={deviceType === 'phone'}
            onPlaySelect={(play) => {
              setRoutes(play.routes.map(r => ({ ...r })));
              setAnimationProgress(0);
              toast.success(`Loaded: ${play.name}`);
            }}
          />
        </div>
        <div className="flex-1 min-h-0">
          <MobileWhiteboard players={players} />
        </div>
        <CoachHelperButton />
      </div>
    );
  }

  const currentPositions = surfacePalette(surface, playType);
  const shadowOn = shadow.enabled && surface === 'football' && playType === 'offense';

  return (
    <TooltipProvider delayDuration={100}>
      <div className={cn(rootHeight, 'bg-background flex flex-col overflow-hidden')}>
        {!embedded && <Header />}

        <main className="flex-1 flex flex-col min-h-0 p-2 gap-2">
          {/* Unified Top Toolbar */}
          <div className="shrink-0 bg-card border rounded-lg p-2 flex flex-wrap items-center gap-2">
            {/* View Mode Toggle */}
            <WhiteboardViewToggle value={viewMode} onChange={setViewMode} compact={true} />

            <div className="w-px h-6 bg-border" />
            
            {/* Play Type Toggle (football only: other sports use one palette) */}
            <ToggleGroup type="single" value={playType} onValueChange={v => v && setPlayType(v as PlayType)} size="sm" className={cn(surface !== 'football' && 'hidden')}>
              <ToggleGroupItem value="offense" className="gap-1 text-xs px-2">
                <Swords className="w-3.5 h-3.5" /> OFF
              </ToggleGroupItem>
              <ToggleGroupItem value="defense" className="gap-1 text-xs px-2">
                <Shield className="w-3.5 h-3.5" /> DEF
              </ToggleGroupItem>
            </ToggleGroup>

            <div className="w-px h-6 bg-border" />

            {/* Playing surface + shadow defense */}
            <SurfaceSelector surface={surface} onChange={handleSurfaceChange} teamDefault={teamDefault} />
            {surface === 'football' && playType === 'offense' && (
              <ShadowDefenseControls
                enabled={shadow.enabled}
                onEnabledChange={shadow.setEnabled}
                coverage={shadow.coverage}
                onCoverageChange={shadow.setCoverage}
              />
            )}

            <div className="w-px h-6 bg-border" />

            {/* Mode Toggle */}
            <ToggleGroup type="single" value={workflowMode} onValueChange={v => v && setWorkflowMode(v as WhiteboardMode)} size="sm">
              <ToggleGroupItem value="position" className="gap-1 text-xs px-2">
                <Move className="w-3.5 h-3.5" /> Place
              </ToggleGroupItem>
              <ToggleGroupItem value="route" className="gap-1 text-xs px-2">
                <Route className="w-3.5 h-3.5" /> Routes
              </ToggleGroupItem>
              <ToggleGroupItem value="draw" className="gap-1 text-xs px-2">
                <Pencil className="w-3.5 h-3.5" /> Draw
              </ToggleGroupItem>
              <ToggleGroupItem value="animate" className="gap-1 text-xs px-2" disabled={routes.length === 0}>
                <Zap className="w-3.5 h-3.5" /> Animate
              </ToggleGroupItem>
            </ToggleGroup>

            <div className="w-px h-6 bg-border" />

            {/* Quick Actions */}
            <div className="flex items-center gap-1">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleUndo} disabled={undoStackRef.current.length === 0}>
                    <Undo2 className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Undo ({undoStackRef.current.length})</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleRedo} disabled={redoStackRef.current.length === 0}>
                    <Redo2 className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Redo ({redoStackRef.current.length})</TooltipContent>
              </Tooltip>
              
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={clearField}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Clear</TooltipContent>
              </Tooltip>
              
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="default"
                    size="sm"
                    className="h-8 gap-1.5 text-xs px-3"
                    onClick={() => setShowSaveDialog(true)}
                    disabled={positions.length === 0}
                  >
                    <Save className="w-3.5 h-3.5" />
                    Save {routes.length > 0 ? 'Play' : 'Formation'}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Save current design</TooltipContent>
              </Tooltip>
            </div>

            <div className="flex-1" />

            {/* Info Badges */}
            <Badge variant="outline" className="text-xs">
              {positions.length} on field
            </Badge>
            {routes.length > 0 && (
              <Badge variant="secondary" className="text-xs">
                {routes.length} routes
              </Badge>
            )}

            {/* Playbook & Rules */}
            <Sheet open={showPlaybook} onOpenChange={setShowPlaybook}>
              <SheetTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1.5 text-xs h-8">
                  <BookOpen className="w-3.5 h-3.5" />
                  Playbook
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-80">
                <SheetHeader>
                  <SheetTitle>Playbook</SheetTitle>
                </SheetHeader>
                <div className="mt-4 space-y-4">
                  {formations.filter(f => f.play_type === playType).length > 0 && (
                    <div>
                      <h4 className="font-medium text-sm mb-2 flex items-center gap-2">
                        <Layers className="w-4 h-4" /> Formations
                      </h4>
                      <div className="grid gap-1">
                        {formations.filter(f => f.play_type === playType).map(f => (
                          <Button key={f.id} variant="ghost" size="sm" className="justify-start h-8" onClick={() => handleFormationSelect(f)}>
                            {f.name}
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}
                  {plays.filter(p => p.play_type === playType).length > 0 && (
                    <div>
                      <h4 className="font-medium text-sm mb-2 flex items-center gap-2">
                        <Route className="w-4 h-4" /> Plays
                      </h4>
                      <div className="grid gap-1">
                        {plays.filter(p => p.play_type === playType).map(p => (
                          <Button key={p.id} variant="ghost" size="sm" className="justify-start h-8" onClick={() => handlePlaySelect(p)}>
                            {p.name}
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </SheetContent>
            </Sheet>

            <QuickRulesDrawer
              trigger={
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <BookOpen className="w-4 h-4" />
                </Button>
              }
            />
          </div>

          {/* League rule reminders: tags follow the side of the ball and the ball position */}
          {surface === 'football' && (
            <RuleReminders
              className="shrink-0"
              context={{ surface: 'whiteboard', side: playType, zone: inferZone(positions, playType) }}
            />
          )}

          {/* Mode-specific Controls */}
          <div className="shrink-0 bg-muted/50 border rounded-lg p-2">
            {workflowMode === 'position' && (
              <div className="flex flex-wrap items-center gap-2">
                {/* Quick-set formation dropdown */}
                <Select key={`${surface}-${playType}`} onValueChange={(id) => {
                  const preset = surfaceFormations(surface, playType, visiblePresets).find(f => f.id === id);
                  if (preset) {
                    if (positions.length > 0) pushUndo();
                    setPositions(preset.positions.map(p => ({ ...p })));
                    setRoutes([]);
                    setAnimationProgress(1);
                    toast.success(`Formation: ${preset.name}`);
                  }
                }}>
                  <SelectTrigger className="w-[180px] h-8 text-xs">
                    <AlignVerticalSpaceAround className="w-3.5 h-3.5 mr-1.5" />
                    <SelectValue placeholder="Set Formation" />
                  </SelectTrigger>
                  <SelectContent>
                    {surfaceFormations(surface, playType, visiblePresets).map(f => (
                      <SelectItem key={f.id} value={f.id} className="text-xs">
                        <div>
                          <span className="font-medium">{f.name}</span>
                          <span className="text-muted-foreground ml-1.5">— {f.description}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <div className="w-px h-6 bg-border" />

                {/* Individual position buttons */}
                {currentPositions.map(pos => {
                  const isOnField = positions.some(p => p.position === pos);
                  return (
                    <Button
                      key={pos}
                      variant={isOnField ? 'secondary' : 'outline'}
                      size="sm"
                      className={cn("h-8 text-xs font-bold", isOnField && "opacity-50")}
                      onClick={() => handleAddPosition(pos)}
                      disabled={isOnField}
                    >
                      {pos}
                    </Button>
                  );
                })}
              </div>
            )}

            {workflowMode === 'route' && (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">Select a route, then tap a player to apply</p>
                <div className="flex flex-wrap gap-1">
                  {visibleRoutes.slice(0, 8).map(route => (
                    <Button
                      key={route.id}
                      variant={selectedRoute?.id === route.id ? 'default' : 'outline'}
                      size="sm"
                      className="h-7 text-xs gap-1"
                      style={selectedRoute?.id === route.id ? { background: route.color } : {}}
                      onClick={() => setSelectedRoute(selectedRoute?.id === route.id ? null : route)}
                    >
                      {route.name}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {workflowMode === 'draw' && (
              <div className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground">Color:</span>
                <div className="flex gap-1">
                  {DRAWING_COLORS.map(color => (
                    <button
                      key={color}
                      className={cn(
                        "w-6 h-6 rounded-full border-2 transition-transform",
                        drawingColor === color ? "scale-110 border-foreground" : "border-transparent"
                      )}
                      style={{ background: color }}
                      onClick={() => setDrawingColor(color)}
                    />
                  ))}
                </div>
                <Button variant="ghost" size="sm" className="ml-auto text-xs h-7" onClick={() => setDrawings([])}>
                  Clear Drawings
                </Button>
              </div>
            )}

            {workflowMode === 'animate' && (
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <Button variant={isAnimating ? 'secondary' : 'default'} size="sm" className="h-8 gap-1" onClick={handlePlayPause}>
                    {isAnimating ? <Pause className="w-4 h-4" /> : <PlayIcon className="w-4 h-4" />}
                    {isAnimating ? 'Pause' : 'Play'}
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleAnimationReset}>
                    <RotateCcw className="w-4 h-4" />
                  </Button>
                </div>
                
                <div className="flex items-center gap-2 flex-1 max-w-xs">
                  <span className="text-xs text-muted-foreground">Speed:</span>
                  <Slider
                    value={[animationSpeed]}
                    onValueChange={([v]) => setAnimationSpeed(v)}
                    min={0.5}
                    max={2}
                    step={0.25}
                    className="flex-1"
                  />
                  <span className="text-xs font-mono w-8">{animationSpeed}x</span>
                </div>

                <div className="flex items-center gap-2">
                  <Switch checked={animationLoop} onCheckedChange={setAnimationLoop} />
                  <Label className="text-xs flex items-center gap-1">
                    <Repeat className="w-3 h-3" /> Loop
                  </Label>
                </div>
              </div>
            )}
          </div>

          {/* Football Field - Takes remaining space */}
          <div className="flex-1 min-h-0">
            <ZoomableField className="h-full w-full">
              <FootballField
                positions={positions}
                routes={routes}
                drawings={drawings}
                onPositionDrag={handlePositionDrag}
                onPositionClick={handlePositionClick}
                onPositionDoubleClick={handlePositionDoubleClick}
                onPositionLongPress={handlePositionLongPress}
                onDrawingAdd={handleDrawingAdd}
                isDrawingMode={isDrawingMode}
                drawingColor={drawingColor}
                animationProgress={animationProgress}
                playerProgress={playerProgress}
                routeSpeeds={routeSpeeds}
                selectedPosition={selectedPositionIndex}
                readonly={workflowMode === 'animate'}
                surface={surface}
                shadowDefense={shadowOn ? { coverage: shadow.coverage } : null}
              />
            </ZoomableField>
          </div>
        </main>

        {/* Player Assignment Dialog */}
        <PlayerAssignment
          open={showPlayerAssignment}
          onOpenChange={setShowPlayerAssignment}
          players={players}
          position={selectedPositionIndex !== undefined ? positions[selectedPositionIndex] : null}
          onAssign={handlePlayerAssign}
        />

        {/* Save Dialog */}
        <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
          <DialogContent className="sm:max-w-xs">
            <DialogHeader>
              <DialogTitle>Save {routes.length > 0 ? 'Play' : 'Formation'}</DialogTitle>
            </DialogHeader>
            <div className="py-4">
              <Label>Name</Label>
              <Input value={saveName} onChange={(e) => setSaveName(e.target.value)} placeholder="Enter name..." className="mt-1" />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowSaveDialog(false)}>Cancel</Button>
              <Button onClick={handleSave}>Save</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </TooltipProvider>
  );
}
