import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { usePlayers } from '@/hooks/usePlayers';
import { useFormations, usePlays, usePlaybookMutations } from '@/hooks/usePlaybook';
import { usePlayerGameStatus } from '@/hooks/usePlayerGameStatus';
import { useWhiteboardSettings } from '@/hooks/useWhiteboardSettings';
import { useCurrentTeam } from '@/hooks/useTeams';
import { useSurface } from '@/hooks/useSurface';
import { useShadowDefense } from '@/hooks/useShadowDefense';
import { useBoardMaximize } from '@/hooks/useBoardMaximize';
import { useDeviceType } from '@/hooks/useDeviceType';
import { FootballField } from './FootballField';
import { ZoomableField } from './ZoomableField';
import { MobileWhiteboardToolbar, WhiteboardMode } from './MobileWhiteboardToolbar';
import { WhiteboardSettingsPanel } from './WhiteboardSettingsPanel';
import { PlayerAssignment } from './PlayerAssignment';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { AnimationSpeedControl } from './AnimationSpeedControl';
import { animationDurationMs, routeSpeedsByPosition } from '@/lib/routeAnimation';
import { isDemoMode } from '@/lib/demoTeam';
import { FieldPosition, PlayerRoute, PlayType, Formation, Play, DrawingPath } from '@/types/playbook';
import { PlayerAnimationSpeed, calculateAnimationMultiplier } from '@/types/whiteboard';
import { BallExchange } from '@/types/playbookEnhanced';
import { RouteTemplate, translateRoute } from '@/data/routeLibrary';
import { PresetFormation } from '@/lib/presetFormations';
import { SURFACES, formationForSurfaceSwitch, positionsFitSurface, spawnPoint, type SurfaceId } from '@/lib/surfaces';
import { Layers, SkipBack, SkipForward, Repeat, Pause, Play as PlayIcon, RotateCcw, Shrink } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface MobileWhiteboardProps {
  players: any[];
}

export function MobileWhiteboard({ players }: MobileWhiteboardProps) {
  const { data: formations = [] } = useFormations();
  const { data: plays = [] } = usePlays();
  const { createFormation, createPlay } = usePlaybookMutations();
  const { data: playerStatuses = [] } = usePlayerGameStatus();
  const { settings: whiteboardSettings } = useWhiteboardSettings();
  const deviceType = useDeviceType();
  const { currentTeam } = useCurrentTeam();
  const { surface, setSurface, teamDefault } = useSurface(currentTeam?.sport, currentTeam?.id ?? 'default');
  const shadow = useShadowDefense();

  const containerRef = useRef<HTMLDivElement>(null);
  // Maximize: the board fills the screen and the toolbar steps aside (works on iOS too).
  const { maximized: isFullscreen, toggle: toggleFullscreen, exit: exitMaximize } = useBoardMaximize();

  // Field state
  const [playType, setPlayType] = useState<PlayType>('offense');
  const [positions, setPositions] = useState<FieldPosition[]>([]);
  const [routes, setRoutes] = useState<PlayerRoute[]>([]);
  const [drawings, setDrawings] = useState<DrawingPath[]>([]);
  const [exchanges, setExchanges] = useState<BallExchange[]>([]);

  // Undo/Redo stacks
  const undoStack = useRef<{ positions: FieldPosition[]; routes: PlayerRoute[]; drawings: DrawingPath[] }[]>([]);
  const redoStack = useRef<{ positions: FieldPosition[]; routes: PlayerRoute[]; drawings: DrawingPath[] }[]>([]);
  const [stackVersion, setStackVersion] = useState(0);

  const pushUndo = useCallback(() => {
    undoStack.current = [...undoStack.current.slice(-49), {
      positions: [...positions], routes: [...routes], drawings: [...drawings],
    }];
    redoStack.current = [];
    setStackVersion(v => v + 1);
  }, [positions, routes, drawings]);

  const handleUndo = useCallback(() => {
    if (undoStack.current.length === 0) return;
    const prev = undoStack.current.pop()!;
    redoStack.current.push({ positions: [...positions], routes: [...routes], drawings: [...drawings] });
    setPositions(prev.positions);
    setRoutes(prev.routes);
    setDrawings(prev.drawings);
    setStackVersion(v => v + 1);
  }, [positions, routes, drawings]);

  const handleRedo = useCallback(() => {
    if (redoStack.current.length === 0) return;
    const next = redoStack.current.pop()!;
    undoStack.current.push({ positions: [...positions], routes: [...routes], drawings: [...drawings] });
    setPositions(next.positions);
    setRoutes(next.routes);
    setDrawings(next.drawings);
    setStackVersion(v => v + 1);
  }, [positions, routes, drawings]);

  // Drawing state
  const [drawingColor, setDrawingColor] = useState('#FF1493');

  // Animation state
  const [isAnimating, setIsAnimating] = useState(false);
  const [animationProgress, setAnimationProgress] = useState(1);
  const [animationSpeed, setAnimationSpeed] = useState(whiteboardSettings.defaultAnimationSpeed);
  const [playerProgress, setPlayerProgress] = useState<Record<string, number>>({});
  // Loop is ON by default on the phone layout so the play keeps running until stopped.
  const [animationLoop, setAnimationLoop] = useState(true);
  const animationRef = useRef<number>();
  // Gap between loops: the play is still "running" so the controls stay up and STOP can cancel it.
  const loopTimer = useRef<ReturnType<typeof setTimeout>>();
  const [loopPending, setLoopPending] = useState(false);

  // UI state
  const [workflowMode, setWorkflowMode] = useState<WhiteboardMode>('position');
  const [selectedPositionIndex, setSelectedPositionIndex] = useState<number>();
  const [showPlayerAssignment, setShowPlayerAssignment] = useState(false);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [showPlaybook, setShowPlaybook] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [selectedRoute, setSelectedRoute] = useState<RouteTemplate | null>(null);

  const isDrawingMode = workflowMode === 'draw';

  // Calculate player animation speeds
  const playerAnimationSpeeds: PlayerAnimationSpeed[] = useMemo(() => {
    return positions
      .filter(pos => pos.playerId)
      .map(pos => {
        const player = players.find((p: any) => p.id === pos.playerId);
        const status = playerStatuses.find((s: any) => s.playerId === pos.playerId);
        const baseSpeed = Number(player?.attributes?.speed) || 5;
        const healthStatus = (status?.status as any) || 'healthy';
        const discountFactor = Number(status?.discountFactor) || 1.0;
        const animationMultiplier = calculateAnimationMultiplier(baseSpeed, healthStatus);
        return {
          playerId: pos.playerId!,
          playerName: pos.playerName || player?.name || 'Unknown',
          baseSpeed,
          effectiveSpeed: baseSpeed * discountFactor,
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
            setLoopPending(true);
            loopTimer.current = setTimeout(() => { setLoopPending(false); setAnimationProgress(0); setPlayerProgress({}); setIsAnimating(true); }, 500);
          }
        }
      };
      animationRef.current = requestAnimationFrame(animate);
      return () => { if (animationRef.current) cancelAnimationFrame(animationRef.current); };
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
    if (existingIndex >= 0) { toast.error(`${position} already on field`); return; }
    pushUndo();
    const newPos: FieldPosition = { position, ...spawnPoint(surface, playType, positions.length) };
    setPositions(prev => [...prev, newPos]);
  }, [positions, playType, surface, pushUndo]);

  // Switching surface keeps the field when every position still exists there (half <-> full court),
  // otherwise it loads the first preset formation of the new surface so the board is never blank.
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

  const handlePositionClick = useCallback((index: number) => {
    setSelectedPositionIndex(index);
    if (selectedRoute) {
      const pos = positions[index];
      const flipX = pos.x > 50;
      const routePoints = translateRoute(selectedRoute, pos.x, pos.y, flipX);
      const newRoute: PlayerRoute = { player: pos.position, route: routePoints, color: selectedRoute.color };
      pushUndo();
      setRoutes(prev => { const filtered = prev.filter(r => r.player !== pos.position); return [...filtered, newRoute]; });
      toast.success(`${selectedRoute.name} → ${pos.position}`);
      setSelectedRoute(null);
      return;
    }
  }, [positions, selectedRoute, pushUndo]);

  const handlePositionDoubleClick = useCallback((index: number) => {
    setSelectedPositionIndex(index);
    setShowPlayerAssignment(true);
  }, []);

  const handlePositionLongPress = useCallback((index: number) => {
    setSelectedPositionIndex(index);
    setShowPlayerAssignment(true);
  }, []);

  const handleDrawingAdd = useCallback((path: DrawingPath) => {
    pushUndo();
    setDrawings(prev => [...prev, path]);
  }, [pushUndo]);

  const clearField = useCallback(() => {
    pushUndo();
    setPositions([]);
    setRoutes([]);
    setDrawings([]);
    setAnimationProgress(1);
    setPlayerProgress({});
  }, [pushUndo]);

  const handlePlayPause = useCallback(() => {
    if (isAnimating || loopPending) {
      if (loopTimer.current) clearTimeout(loopTimer.current);
      setLoopPending(false);
      setIsAnimating(false);
    }
    else { if (animationProgress >= 1) { setAnimationProgress(0); setPlayerProgress({}); } setIsAnimating(true); }
  }, [isAnimating, loopPending, animationProgress]);

  const handleAnimationReset = useCallback(() => {
    if (loopTimer.current) clearTimeout(loopTimer.current);
    setLoopPending(false);
    setIsAnimating(false);
    setAnimationProgress(0);
    setPlayerProgress({});
  }, []);

  const handlePlayerAssign = useCallback((playerId: string, playerName: string, jerseyNumber: number) => {
    if (selectedPositionIndex === undefined) return;
    pushUndo();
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
  }, [selectedPositionIndex, pushUndo]);

  const handleFormationSelect = useCallback((formation: Formation) => {
    pushUndo();
    // Saved formations are flag-football; show them on the football field.
    if (!positionsFitSurface(formation.positions, surface)) setSurface('football');
    setPositions(formation.positions.map(p => ({ ...p })));
    setRoutes([]);
    setAnimationProgress(1);
    setShowPlaybook(false);
    toast.success(`Loaded: ${formation.name}`);
  }, [pushUndo, surface, setSurface]);

  const handlePlaySelect = useCallback((play: Play) => {
    pushUndo();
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
  }, [pushUndo, formations, positions.length, surface, setSurface]);

  const handlePresetFormation = useCallback((preset: PresetFormation) => {
    pushUndo();
    setPositions(preset.positions.map(p => ({ ...p })));
    setRoutes([]);
    setAnimationProgress(1);
    toast.success(`Formation: ${preset.name}`);
  }, [pushUndo]);

  const handleSave = useCallback(() => {
    if (!saveName.trim()) { toast.error('Please enter a name'); return; }
    if (routes.length > 0) {
      createPlay.mutate({ name: saveName, play_type: playType, category: 'custom', routes, is_preset: false });
    } else {
      createFormation.mutate({ name: saveName, play_type: playType, positions, is_preset: false });
    }
    setShowSaveDialog(false);
    setSaveName('');
    toast.success('Saved!');
  }, [saveName, routes, positions, playType, createPlay, createFormation]);

  // Show animate controls as floating bar when in animate mode
  const showAnimateBar = workflowMode === 'animate' && routes.length > 0;

  return (
    <div
      ref={containerRef}
      className={cn(
        "flex flex-col bg-background",
        isFullscreen ? "fixed inset-0 z-50" : "h-full"
      )}
      data-testid="mobile-board"
      data-maximized={isFullscreen ? 'true' : 'false'}
    >
      {/* Unified Top Toolbar (hidden while maximized) */}
      {!isFullscreen && <MobileWhiteboardToolbar
        mode={workflowMode}
        onModeChange={setWorkflowMode}
        playType={playType}
        onPlayTypeChange={setPlayType}
        hasPositions={positions.length > 0}
        hasRoutes={routes.length > 0}
        isAnimating={isAnimating || loopPending}
        onPlayPause={handlePlayPause}
        onReset={handleAnimationReset}
        onSave={() => setShowSaveDialog(true)}
        onClear={clearField}
        onUndo={handleUndo}
        onRedo={handleRedo}
        undoCount={undoStack.current.length}
        redoCount={redoStack.current.length}
        onOpenPlaybook={() => setShowPlaybook(true)}
        onOpenSettings={() => setShowSettings(true)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={() => toggleFullscreen()}
        currentPositions={positions}
        onPositionAdd={handleAddPosition}
        selectedRoute={selectedRoute}
        onRouteSelect={setSelectedRoute}
        drawingColor={drawingColor}
        onDrawingColorChange={setDrawingColor}
        onClearDrawings={() => { pushUndo(); setDrawings([]); }}
        onPresetFormation={handlePresetFormation}
        surface={surface}
        onSurfaceChange={handleSurfaceChange}
        teamDefaultSurface={teamDefault}
        shadowDefense={{
          enabled: shadow.enabled,
          onEnabledChange: shadow.setEnabled,
          coverage: shadow.coverage,
          onCoverageChange: shadow.setCoverage,
        }}
      />}

      {/* Football Field — fills all remaining space */}
      <div className="flex-1 min-h-0 overflow-hidden relative">
        {isFullscreen && (
          <Button
            variant="secondary"
            size="icon"
            className="absolute left-2 top-2 z-30 h-11 w-11 rounded-full shadow-lg"
            aria-label="Exit maximized view"
            title="Exit maximized view"
            onClick={() => { void exitMaximize(); }}
            style={{ marginTop: 'env(safe-area-inset-top)', marginLeft: 'env(safe-area-inset-left)' }}
          >
            <Shrink className="w-5 h-5" />
          </Button>
        )}
        <ZoomableField className="h-full w-full" fitAspect={100 / 140}>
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
            routeVisualization={whiteboardSettings.routeVisualization}
            exchanges={exchanges}
            showExchanges={whiteboardSettings.showExchanges}
            surface={surface}
            shadowDefense={shadow.enabled && surface === 'football' && playType === 'offense' ? { coverage: shadow.coverage } : null}
          />
        </ZoomableField>

        {/* Floating animate controls: visible in animate mode and whenever a play is running */}
        {(showAnimateBar || isAnimating || loopPending) && (
          <div
            data-testid="animate-bar"
            className="absolute bottom-2 left-2 right-[76px] z-10 flex flex-col gap-1.5 bg-background/95 backdrop-blur-sm border rounded-lg px-2 py-2 shadow-lg"
          >
            <div className="flex items-center justify-between gap-1">
              <Button variant="ghost" size="sm" aria-label="Step back" className="h-11 w-11 p-0" onClick={() => setAnimationProgress(Math.max(0, animationProgress - 0.1))}>
                <SkipBack className="w-5 h-5" />
              </Button>
              <Button
                variant={isAnimating || loopPending ? 'default' : 'outline'}
                size="sm"
                aria-label={isAnimating || loopPending ? 'Pause' : 'Play'}
                className={cn(
                  "h-11 w-11 p-0 rounded-full",
                  (isAnimating || loopPending) && "bg-green-600 hover:bg-green-700"
                )}
                onClick={handlePlayPause}
              >
                {isAnimating || loopPending ? <Pause className="w-5 h-5" /> : <PlayIcon className="w-5 h-5 ml-0.5" />}
              </Button>
              <Button variant="ghost" size="sm" aria-label="Step forward" className="h-11 w-11 p-0" onClick={() => setAnimationProgress(Math.min(1, animationProgress + 0.1))}>
                <SkipForward className="w-5 h-5" />
              </Button>
              <Button variant="ghost" size="sm" aria-label="Reset" className="h-11 w-11 p-0" onClick={handleAnimationReset}>
                <RotateCcw className="w-5 h-5" />
              </Button>
              <Button
                variant={animationLoop ? 'default' : 'ghost'}
                size="sm"
                aria-label="Loop"
                aria-pressed={animationLoop}
                className="h-11 w-11 p-0"
                onClick={() => setAnimationLoop(!animationLoop)}
              >
                <Repeat className="w-5 h-5" />
              </Button>
            </div>
            <AnimationSpeedControl speed={animationSpeed} onChange={setAnimationSpeed} />
          </div>
        )}
      </div>

      {/* Playbook Sheet */}
      <Sheet open={showPlaybook} onOpenChange={setShowPlaybook}>
        <SheetContent side="bottom" className="h-[50vh]">
          <SheetHeader><SheetTitle>Playbook</SheetTitle></SheetHeader>
          <div className="mt-4 space-y-4 overflow-y-auto max-h-[calc(50vh-80px)]">
            <div>
              <h4 className="font-medium text-sm mb-2">Formations</h4>
              <div className="grid grid-cols-2 gap-2">
                {formations.filter(f => f.play_type === playType).map(f => (
                  <Button key={f.id} variant="outline" size="sm" className="justify-start text-xs" onClick={() => handleFormationSelect(f)}>
                    <Layers className="w-3 h-3 mr-1.5" />{f.name}
                  </Button>
                ))}
              </div>
            </div>
            <div>
              <h4 className="font-medium text-sm mb-2">Plays</h4>
              <div className="grid grid-cols-2 gap-2">
                {plays.filter(p => p.play_type === playType).map(p => (
                  <Button key={p.id} variant="outline" size="sm" className="justify-start text-xs" onClick={() => handlePlaySelect(p)}>
                    {p.name}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Settings Sheet */}
      <Sheet open={showSettings} onOpenChange={setShowSettings}>
        <SheetContent side="right" className="w-72">
          <SheetHeader><SheetTitle>Settings</SheetTitle></SheetHeader>
          <div className="mt-4"><WhiteboardSettingsPanel compact /></div>
        </SheetContent>
      </Sheet>

      {/* Player Assignment */}
      <PlayerAssignment
        open={showPlayerAssignment}
        onOpenChange={setShowPlayerAssignment}
        position={selectedPositionIndex !== undefined ? positions[selectedPositionIndex] : null}
        players={players as any}
        onAssign={handlePlayerAssign}
      />

      {/* Save Dialog */}
      <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
        <DialogContent className="max-w-[90vw] sm:max-w-md">
          <DialogHeader><DialogTitle>Save {routes.length > 0 ? 'Play' : 'Formation'}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input value={saveName} onChange={(e) => setSaveName(e.target.value)} placeholder="My play..." autoFocus />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setShowSaveDialog(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={!saveName.trim()}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
