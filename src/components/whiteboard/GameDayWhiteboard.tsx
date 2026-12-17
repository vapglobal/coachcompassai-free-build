import { useState, useEffect, useCallback, useRef, useMemo, type ReactNode } from 'react';
import { usePlayers } from '@/hooks/usePlayers';
import { useFormations, usePlays, usePlaybookMutations } from '@/hooks/usePlaybook';
import { usePlayerGameStatus } from '@/hooks/usePlayerGameStatus';
import { useWhiteboardRealtime } from '@/hooks/useWhiteboardRealtime';
import { useOfflineSync } from '@/hooks/useOfflineSync';
import { useOfflinePlayers, useOfflineFormations, useOfflinePlays } from '@/hooks/useOfflineData';
import { useWhiteboardSettings } from '@/hooks/useWhiteboardSettings';
import { useDeviceType } from '@/hooks/useDeviceType';
import { useAuth } from '@/contexts/AuthContext';
import { useCurrentTeam } from '@/hooks/useTeams';
import { useSurface } from '@/hooks/useSurface';
import { useGamePlanPlays } from '@/hooks/useGamePlans';
import { useBoardMaximize } from '@/hooks/useBoardMaximize';
import { useLandscapePhone } from '@/hooks/useLandscapePhone';
import { useShadowDefense } from '@/hooks/useShadowDefense';
import { SurfaceSelector } from './SurfaceSelector';
import { ZoomableField } from './ZoomableField';
import { ShadowDefenseControls } from './DefensiveOverlay';
import { FootballField } from './FootballField';
import { PlayerAssignment } from './PlayerAssignment';
import { QBActionSelector } from './QBActionSelector';
import { WhiteboardSettingsPanel } from './WhiteboardSettingsPanel';
import { VideoShareDialog } from './VideoShareDialog';
import { PinnedPlaysStrip } from './PinnedPlaysStrip';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { FieldPosition, PlayerRoute, PlayType, Formation, Play, DrawingPath, POSITION_COLORS } from '@/types/playbook';
import { PlayerAnimationSpeed, calculateAnimationMultiplier } from '@/types/whiteboard';
import { QBDropback, ExchangeType, translateQBDropback } from '@/types/playbookEnhanced';
import { RouteTemplate, translateRoute, ROUTE_LIBRARY } from '@/data/routeLibrary';
import { animationDurationMs, routeSpeedsByPosition } from '@/lib/routeAnimation';
import { isDemoMode } from '@/lib/demoTeam';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import {
  Play as PlayIcon,
  Pause,
  RotateCcw,
  Clock,
  Users,
  Layers,
  Save,
  ChevronRight,
  CheckCircle,
  XCircle,
  ArrowUpCircle,
  ArrowDownCircle,
  Target,
  Zap,
  Repeat,
  ListOrdered,
  Wifi,
  WifiOff,
  Printer,
  CloudOff,
  Video,
  Share2,
  Flag,
  Ban,
  HandMetal,
  ShieldAlert,
  Undo2,
  Redo2,
  Expand,
  Shrink,
  MoreHorizontal,
} from 'lucide-react';

/** The field is drawn in a 100 x 140 viewBox. */
const FIELD_ASPECT = 100 / 140;

// Play outcome types
type PlayOutcome = 'success' | 'incomplete' | 'interception' | 'flag_pull' | 'touchdown' | 'no_gain';

interface PlayLogEntry {
  id: string;
  playId?: string;
  playName: string;
  positions: FieldPosition[];
  outcome?: PlayOutcome;
  yardsGained?: number;
  down?: number;
  timestamp: Date;
}

interface DrivePlay {
  id: string;
  name: string;
  formation?: Formation;
  play?: Play;
}
interface GameDayWhiteboardProps {
  initialPositions?: FieldPosition[];
  initialRoutes?: PlayerRoute[];
  initialDrawings?: DrawingPath[];
  onStateChange?: (state: { positions: FieldPosition[]; routes: PlayerRoute[]; drawings: DrawingPath[] }) => void;
  /** Shown at the top of the side rail when a phone is held sideways (the page's view switcher). */
  railHeader?: ReactNode;
  /** Open with this play on the board (the link from live Game Day: /whiteboard?play=<id>). */
  linkPlayId?: string | null;
  /** Open with this game plan as the drive queue and its first play on the board (/whiteboard?gameplan=<id>). */
  linkPlanId?: string | null;
}

export function GameDayWhiteboard({ initialPositions, initialRoutes, initialDrawings, onStateChange, railHeader, linkPlayId, linkPlanId }: GameDayWhiteboardProps = {}) {
  const { user } = useAuth();
  const deviceType = useDeviceType();
  const { currentTeam } = useCurrentTeam();
  const { surface, setSurface, teamDefault } = useSurface(currentTeam?.sport, currentTeam?.id ?? 'default');
  const shadow = useShadowDefense();
  const { players: onlinePlayers } = usePlayers();
  const { data: onlineFormations = [] } = useFormations();
  const { data: onlinePlays = [] } = usePlays();
  const { data: playerStatuses = [] } = usePlayerGameStatus();
  
  // Offline data hooks
  const { status: syncStatus } = useOfflineSync();
  const offlinePlayers = useOfflinePlayers();
  const offlineFormations = useOfflineFormations();
  const offlinePlays = useOfflinePlays();
  
  // Use offline data when disconnected (demo mode always uses the demo team)
  const useLiveData = syncStatus.isOnline || isDemoMode();
  const players = useLiveData ? onlinePlayers : (offlinePlayers.map(p => ({
    id: p.id,
    name: p.name,
    last_name: p.last_name || null,
    jersey_number: p.jersey_number,
    availability: p.availability,
    string_assignment: p.string_assignment || null,
    birthday: null,
    grade: null,
    school: null,
    captain_history: false,
    created_at: '',
    updated_at: '',
    attributes: p.attributes,
  })) as any[]);
  
  const formations: Formation[] = useLiveData
    ? onlineFormations 
    : offlineFormations.map(f => ({
        id: f.id,
        name: f.name,
        play_type: f.play_type,
        positions: f.positions,
        is_preset: false,
        created_at: '',
        updated_at: '',
      }));
      
  const plays: Play[] = useLiveData
    ? onlinePlays 
    : offlinePlays.map(p => ({
        id: p.id,
        name: p.name,
        play_type: p.play_type,
        category: p.category as any,
        routes: p.routes,
        is_preset: false,
        created_at: '',
        updated_at: '',
      }));

  // Realtime sync - only when online
  const [roomId] = useState('game-day-' + new Date().toISOString().split('T')[0]);
  const { isConnected, connectedCoaches, broadcastState, myColor } = useWhiteboardRealtime({
    roomId,
    userId: user?.id || 'anonymous',
    userName: user?.email?.split('@')[0] || 'Coach',
    onStateChange: syncStatus.isOnline ? (state) => {
      if (state.positions) setPositions(state.positions);
      if (state.routes) setRoutes(state.routes);
      if (state.playType) setPlayType(state.playType);
    } : undefined,
  });

  // Field state - initialized from shared state if provided
  const [playType, setPlayType] = useState<PlayType>('offense');
  const [positions, setPositions] = useState<FieldPosition[]>(initialPositions || []);
  const [routes, setRoutes] = useState<PlayerRoute[]>(initialRoutes || []);
  const [drawings, setDrawings] = useState<DrawingPath[]>(initialDrawings || []);

  // Sync state changes back to parent for mode persistence
  const onStateChangeRef = useRef(onStateChange);
  onStateChangeRef.current = onStateChange;
  useEffect(() => {
    onStateChangeRef.current?.({ positions, routes, drawings });
  }, [positions, routes, drawings]);

  // Selected formation/play
  const [selectedFormation, setSelectedFormation] = useState<Formation | null>(null);
  const [selectedPlay, setSelectedPlay] = useState<Play | null>(null);

  // Whiteboard settings
  const { settings: whiteboardSettings } = useWhiteboardSettings();

  // Animation state - use settings for defaults
  const [isAnimating, setIsAnimating] = useState(false);
  const [animationProgress, setAnimationProgress] = useState(1);
  const [animationSpeed, setAnimationSpeed] = useState(whiteboardSettings.defaultAnimationSpeed);
  const [animationLoop, setAnimationLoop] = useState(whiteboardSettings.loopAnimation);
  const [playerProgress, setPlayerProgress] = useState<Record<string, number>>({});
  const animationRef = useRef<number>();
  const fieldRef = useRef<SVGSVGElement>(null);

  // QB Action state
  const [selectedQBDropback, setSelectedQBDropback] = useState<QBDropback | undefined>();
  const [selectedExchange, setSelectedExchange] = useState<ExchangeType | undefined>();

  // Shot clock - use settings
  const [shotClockActive, setShotClockActive] = useState(false);
  const [shotClockTime, setShotClockTime] = useState(whiteboardSettings.shotClockDuration);
  const shotClockRef = useRef<NodeJS.Timeout>();

  // Drive queue
  const [driveQueue, setDriveQueue] = useState<DrivePlay[]>([]);
  const [currentDriveIndex, setCurrentDriveIndex] = useState(0);

  // Play logging
  const [playLog, setPlayLog] = useState<PlayLogEntry[]>([]);
  const [showOutcomeDialog, setShowOutcomeDialog] = useState(false);
  const [pendingOutcome, setPendingOutcome] = useState<Partial<PlayLogEntry> | null>(null);

  // UI state
  const [showPlaybook, setShowPlaybook] = useState(false);
  const [showDriveQueue, setShowDriveQueue] = useState(false);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [showVideoShare, setShowVideoShare] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [showPlayerAssignment, setShowPlayerAssignment] = useState(false);
  const [selectedPositionIndex, setSelectedPositionIndex] = useState<number>();

  // Undo/redo stacks
  const undoStack = useRef<{ positions: FieldPosition[]; routes: PlayerRoute[]; drawings: DrawingPath[] }[]>([]);
  const redoStack = useRef<{ positions: FieldPosition[]; routes: PlayerRoute[]; drawings: DrawingPath[] }[]>([]);
  const [stackVersion, setStackVersion] = useState(0);

  const pushUndo = useCallback(() => {
    undoStack.current = [...undoStack.current.slice(-49), {
      positions: [...positions],
      routes: [...routes],
      drawings: [...drawings],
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
    toast.info('Undone');
  }, [positions, routes, drawings]);

  const handleRedo = useCallback(() => {
    if (redoStack.current.length === 0) return;
    const next = redoStack.current.pop()!;
    undoStack.current.push({ positions: [...positions], routes: [...routes], drawings: [...drawings] });
    setPositions(next.positions);
    setRoutes(next.routes);
    setDrawings(next.drawings);
    setStackVersion(v => v + 1);
    toast.info('Redone');
  }, [positions, routes, drawings]);

  // Calculate player animation speeds
  const playerAnimationSpeeds: PlayerAnimationSpeed[] = useMemo(() => {
    return positions
      .filter(pos => pos.playerId)
      .map(pos => {
        const player = players.find(p => p.id === pos.playerId);
        const status = playerStatuses.find(s => s.playerId === pos.playerId);
        const baseSpeed = player?.attributes?.speed || 5;
        const healthStatus = (status?.status as any) || 'healthy';
        return {
          playerId: pos.playerId!,
          playerName: pos.playerName || player?.name || 'Unknown',
          baseSpeed,
          effectiveSpeed: baseSpeed * (status?.discountFactor || 1.0),
          animationMultiplier: calculateAnimationMultiplier(baseSpeed, healthStatus),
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
          const newProgress: Record<string, number> = {};
          playerAnimationSpeeds.forEach(ps => {
            newProgress[ps.playerId] = Math.min(1, progress * ps.animationMultiplier);
          });
          setPlayerProgress(newProgress);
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
            }, 800);
          }
        }
      };

      animationRef.current = requestAnimationFrame(animate);
      return () => {
        if (animationRef.current) cancelAnimationFrame(animationRef.current);
      };
    }
  }, [isAnimating, animationSpeed, playerAnimationSpeeds, animationLoop, routes, routeSpeeds]);

  // Shot clock
  useEffect(() => {
    if (shotClockActive && shotClockTime > 0) {
      shotClockRef.current = setInterval(() => {
        setShotClockTime(prev => {
          if (prev <= 1) {
            setShotClockActive(false);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(shotClockRef.current);
    }
  }, [shotClockActive, shotClockTime]);

  // Load formation with players auto-assigned from depth chart
  const loadFormation = useCallback((formation: Formation) => {
    // Sort by string_assignment (1=starter, 2=rotation, 3=dev) then jersey
    const availablePlayers = [...players]
      .filter(p => p.availability !== false)
      .sort((a, b) => (a.string_assignment || 99) - (b.string_assignment || 99));
    
    const usedPlayerIds = new Set<string>();
    // Demo formations ship with their own player assignments; keep them.
    const keepOwn = isDemoMode();
    const assignedPositions = formation.positions.map(pos => {
      // Find next available player not yet assigned
      const preset = keepOwn && pos.playerId ? availablePlayers.find(p => p.id === pos.playerId && !usedPlayerIds.has(p.id)) : undefined;
      const player = preset || availablePlayers.find(p => !usedPlayerIds.has(p.id));
      if (player) usedPlayerIds.add(player.id);
      return {
        ...pos,
        playerId: player?.id,
        playerName: player?.name,
        jerseyNumber: player?.jersey_number,
      };
    });
    
    setPositions(assignedPositions);
    setSelectedFormation(formation);
    setRoutes([]);
    setAnimationProgress(1);
    
    // Broadcast to other coaches
    broadcastState({ positions: assignedPositions, playType });
    
    toast.success(`Loaded: ${formation.name}`);
  }, [players, playType, broadcastState]);

  // Load play - anchored routes are linked to positions
  const loadPlay = useCallback((play: Play) => {
    // A saved play brings its own formation when the field is empty (always in demo mode).
    let basePositions = positions;
    const own = play.formation_id ? formations.find(f => f.id === play.formation_id) : undefined;
    if (own && (positions.length === 0 || isDemoMode())) {
      basePositions = own.positions.map(p => ({ ...p }));
      setPositions(basePositions);
      setSelectedFormation(own);
    }
    // Create anchored routes linked to current positions
    const anchoredRoutes: PlayerRoute[] = play.routes.map((route, idx) => {
      // Find matching position for this route's player
      const matchingPosition = basePositions.find(p => p.position === route.player);
      if (matchingPosition) {
        // Translate route to start from player's position
        const translatedPoints = route.route.map((point, pIdx) => {
          if (pIdx === 0) {
            return { x: matchingPosition.x, y: matchingPosition.y };
          }
          // Offset subsequent points relative to player position
          const baseRoute = play.routes[idx].route;
          const deltaX = point.x - baseRoute[0].x;
          const deltaY = point.y - baseRoute[0].y;
          return { 
            x: matchingPosition.x + deltaX, 
            y: matchingPosition.y + deltaY 
          };
        });
        return { ...route, route: translatedPoints };
      }
      return route;
    });
    
    setRoutes(anchoredRoutes);
    setSelectedPlay(play);
    setAnimationProgress(0);
    setPlayerProgress({});
    
    // Only auto-start if setting enabled
    if (whiteboardSettings.autoStartAnimation) {
      setTimeout(() => setIsAnimating(true), 200);
    }
    
    // Broadcast to other coaches
    broadcastState({ routes: anchoredRoutes, playType });
    
    toast.success(`${play.name} loaded`, { duration: 1500 });
  }, [playType, broadcastState, positions, formations, whiteboardSettings.autoStartAnimation]);

  // Quick load: formation + play combo
  const quickLoad = useCallback((formation: Formation, play?: Play) => {
    loadFormation(formation);
    if (play) {
      setTimeout(() => loadPlay(play), 100);
    }
    
    // Start shot clock (the length set in whiteboard settings)
    setShotClockTime(whiteboardSettings.shotClockDuration);
    setShotClockActive(true);
  }, [loadFormation, loadPlay, whiteboardSettings.shotClockDuration]);

  // Run play - logs it and shows outcome dialog
  const runPlay = useCallback(() => {
    setIsAnimating(false);
    setShotClockActive(false);
    
    setPendingOutcome({
      id: crypto.randomUUID(),
      playId: selectedPlay?.id,
      playName: selectedPlay?.name || selectedFormation?.name || 'Custom Play',
      positions: [...positions],
      timestamp: new Date(),
    });
    setShowOutcomeDialog(true);
  }, [selectedPlay, selectedFormation, positions]);

  // Log outcome
  const logOutcome = useCallback((outcome: PlayOutcome, yards?: number) => {
    if (pendingOutcome) {
      const entry: PlayLogEntry = {
        ...pendingOutcome as PlayLogEntry,
        outcome,
        yardsGained: yards,
        down: playLog.length + 1,
      };
      setPlayLog(prev => [...prev, entry]);
      toast.success(`Play logged: ${outcome}${yards ? ` (${yards} yds)` : ''}`);
    }
    setShowOutcomeDialog(false);
    setPendingOutcome(null);
  }, [pendingOutcome, playLog]);

  // Replay last play
  const replayLast = useCallback(() => {
    setAnimationProgress(0);
    setPlayerProgress({});
    setIsAnimating(true);
  }, []);

  // Player assignment handlers
  const handlePositionDoubleClick = useCallback((index: number) => {
    setSelectedPositionIndex(index);
    setShowPlayerAssignment(true);
  }, []);

  const handlePositionLongPress = useCallback((index: number) => {
    setSelectedPositionIndex(index);
    setShowPlayerAssignment(true);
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

  // Mirror play (flip left/right)
  const mirrorPlay = useCallback(() => {
    pushUndo();
    setPositions(prev => prev.map(p => ({ ...p, x: 100 - p.x })));
    setRoutes(prev => prev.map(r => ({
      ...r,
      route: r.route.map(p => ({ x: 100 - p.x, y: p.y })),
    })));
    toast.info('Play mirrored');
  }, [pushUndo]);

  // Add to drive queue
  const addToDriveQueue = useCallback((item: DrivePlay) => {
    setDriveQueue(prev => [...prev, item]);
    toast.success(`Added to drive: ${item.name}`);
  }, []);

  // Load next in drive queue
  const loadNextInDrive = useCallback(() => {
    if (currentDriveIndex < driveQueue.length) {
      const item = driveQueue[currentDriveIndex];
      if (item.formation) loadFormation(item.formation);
      if (item.play) setTimeout(() => loadPlay(item.play!), 100);
      setCurrentDriveIndex(prev => prev + 1);
    } else {
      toast.info('End of drive queue');
    }
  }, [currentDriveIndex, driveQueue, loadFormation, loadPlay]);

  // Opened from a link: put that play on the board, or queue that game plan and load its first play. Once per link.
  const { data: linkPlanPlays = [] } = useGamePlanPlays(linkPlanId || undefined);
  const linkApplied = useRef<string | null>(null);
  useEffect(() => {
    if (plays.length === 0) return;
    if (linkPlayId && linkApplied.current !== `play:${linkPlayId}`) {
      const linked = plays.find((p) => p.id === linkPlayId);
      if (!linked) return;
      linkApplied.current = `play:${linkPlayId}`;
      setPlayType(linked.play_type);
      // A linked play comes with its own formation, whatever was on the board before.
      const own = linked.formation_id ? formations.find((f) => f.id === linked.formation_id) : undefined;
      if (own) quickLoad(own, linked); else loadPlay(linked);
      return;
    }
    if (!linkPlayId && linkPlanId && linkApplied.current !== `plan:${linkPlanId}` && linkPlanPlays.length > 0) {
      const queue = linkPlanPlays
        .map((pp) => plays.find((p) => p.id === pp.play_id))
        .filter((p): p is Play => !!p)
        .map((p) => ({ id: p.id, name: p.name, play: p, formation: p.formation_id ? formations.find((f) => f.id === p.formation_id) : undefined }));
      if (queue.length === 0) return;
      linkApplied.current = `plan:${linkPlanId}`;
      setDriveQueue(queue);
      setCurrentDriveIndex(1);
      if (queue[0].formation) quickLoad(queue[0].formation, queue[0].play); else loadPlay(queue[0].play);
      toast.success(`Game plan loaded: ${queue.length} plays in the drive queue`);
    }
  }, [linkPlayId, linkPlanId, linkPlanPlays, plays, formations]); // eslint-disable-line react-hooks/exhaustive-deps

  // Filter plays/formations by type
  const offenseFormations = formations.filter(f => f.play_type === 'offense');
  const defenseFormations = formations.filter(f => f.play_type === 'defense');
  const offensePlays = plays.filter(p => p.play_type === 'offense');
  const defensePlays = plays.filter(p => p.play_type === 'defense');

  const currentFormations = playType === 'offense' ? offenseFormations : defenseFormations;
  const currentPlays = playType === 'offense' ? offensePlays : defensePlays;

  // Shot clock color
  const shotClockColor = shotClockTime <= 5 ? 'text-destructive' : shotClockTime <= 10 ? 'text-warning' : 'text-foreground';

  // ---- layout ----------------------------------------------------------
  // Phones (and a phone turned sideways) get a one-row top bar with the rest under
  // "More"; a sideways phone moves every bar to a side rail so the field gets the
  // full height. Maximize hides all of it.
  const landscapePhone = useLandscapePhone();
  const maximize = useBoardMaximize();
  const compact = deviceType === 'phone' || landscapePhone;
  const railLayout = landscapePhone && !maximize.maximized;
  const selectWidth = compact ? 'w-full min-w-0' : 'w-[140px]';
  const clockBase = compact
    ? 'flex h-11 shrink-0 items-center gap-1 px-2 rounded-lg border-2 font-mono text-lg font-bold transition-colors'
    : 'flex items-center gap-2 px-3 py-1 rounded-lg border-2 font-mono text-2xl font-bold transition-colors';

  const togglePlay = () => {
    if (isAnimating) {
      setIsAnimating(false);
    } else {
      if (animationProgress >= 1) {
        setAnimationProgress(0);
        setPlayerProgress({});
      }
      setIsAnimating(true);
    }
  };

  const connectionBadge = (
    <div className="flex items-center gap-1 mr-2">
      {syncStatus.isOnline ? (
        isConnected ? (
          <Badge variant="outline" className="gap-1 text-xs bg-green-500/20 text-green-600">
            <Wifi className="w-3 h-3" />
            {connectedCoaches.length + 1}
          </Badge>
        ) : (
          <Badge variant="outline" className="gap-1 text-xs bg-yellow-500/20 text-yellow-600">
            <Wifi className="w-3 h-3" />
            Connecting...
          </Badge>
        )
      ) : (
        <Badge variant="secondary" className="gap-1 text-xs">
          <CloudOff className="w-3 h-3" />
          Offline
        </Badge>
      )}
    </div>
  );

  const formationSelect = (
    <Select 
      value={selectedFormation?.id || ''} 
      onValueChange={(id) => {
        const formation = currentFormations.find(f => f.id === id);
        if (formation) loadFormation(formation);
      }}
    >
      <SelectTrigger aria-label="Formation" className={cn(compact ? 'h-11' : 'h-9 [@media(pointer:coarse)]:h-11', selectWidth)}>
        <Layers className="w-4 h-4 mr-1" />
        <SelectValue placeholder="Formation" />
      </SelectTrigger>
      <SelectContent>
        {currentFormations.map(f => (
          <SelectItem key={f.id} value={f.id}>
            {f.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  const playSelect = (
    <Select 
      value={selectedPlay?.id || ''} 
      onValueChange={(id) => {
        const play = currentPlays.find(p => p.id === id);
        if (play) loadPlay(play);
      }}
    >
      <SelectTrigger aria-label="Play" className={cn(compact ? 'h-11' : 'h-9 [@media(pointer:coarse)]:h-11', selectWidth)}>
        <Zap className="w-4 h-4 mr-1" />
        <SelectValue placeholder="Play" />
      </SelectTrigger>
      <SelectContent>
        {currentPlays.map(p => (
          <SelectItem key={p.id} value={p.id}>
            <span className={cn(
              "flex items-center gap-1",
              !p.is_preset && "text-primary font-medium" // Custom plays highlighted
            )}>
              {!p.is_preset && <span className="w-2 h-2 rounded-full bg-primary" />}
              {p.name}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  const qbSelector = (
    <QBActionSelector
      selectedDropback={selectedQBDropback}
      selectedExchange={selectedExchange}
      onSelectDropback={(dropback) => {
        setSelectedQBDropback(dropback);
        // Add QB dropback route to routes
        const qbPosition = positions.find(p => p.position === 'QB');
        if (qbPosition) {
          const dropbackPath = translateQBDropback(dropback, { x: qbPosition.x, y: qbPosition.y });
          const qbRoute: PlayerRoute = {
            player: 'QB',
            route: dropbackPath,
            color: POSITION_COLORS['QB'] || '#FFD700',
          };
          setRoutes(prev => {
            const filtered = prev.filter(r => r.player !== 'QB');
            return [...filtered, qbRoute];
          });
        }
      }}
      onSelectExchange={setSelectedExchange}
      compact
      className={compact ? 'h-11' : undefined}
    />
  );

  const surfaceControls = (
    <>
      <SurfaceSelector surface={surface} onChange={setSurface} teamDefault={teamDefault} compact={compact} className={compact ? 'h-11' : undefined} />
      {surface === 'football' && playType === 'offense' && (
        <ShadowDefenseControls
          enabled={shadow.enabled}
          onEnabledChange={shadow.setEnabled}
          coverage={shadow.coverage}
          onCoverageChange={shadow.setCoverage}
          compact={compact}
        />
      )}
    </>
  );

  const shotClockEl = (
    <div 
      role="button"
      aria-label="Shot clock"
      className={cn(
        clockBase,
        shotClockColor,
        shotClockTime <= 5 && "border-destructive bg-destructive/10 animate-pulse"
      )}
      onClick={() => {
        if (shotClockActive) {
          setShotClockActive(false);
        } else {
          setShotClockTime(whiteboardSettings.shotClockDuration);
          setShotClockActive(true);
        }
      }}
    >
      <Clock className="w-5 h-5" />
      {shotClockTime}s
    </div>
  );

  const driveQueueSheet = (
    <Sheet open={showDriveQueue} onOpenChange={setShowDriveQueue}>
      <SheetContent side="right" className="w-80">
        <SheetHeader>
          <SheetTitle>Drive Queue</SheetTitle>
        </SheetHeader>
        <div className="mt-4 space-y-2">
          {driveQueue.length === 0 ? (
            <p className="text-sm text-muted-foreground">No plays queued</p>
          ) : (
            driveQueue.map((item, i) => (
              <div 
                key={item.id}
                className={cn(
                  "p-2 rounded border flex items-center justify-between",
                  i === currentDriveIndex && "border-primary bg-primary/10"
                )}
              >
                <span className="text-sm font-medium">
                  {i + 1}. {item.name}
                </span>
                {i < currentDriveIndex && <CheckCircle className="w-4 h-4 text-green-500" />}
              </div>
            ))
          )}
          {driveQueue.length > 0 && currentDriveIndex < driveQueue.length && (
            <Button className="w-full mt-4" onClick={loadNextInDrive}>
              <ChevronRight className="w-4 h-4 mr-1" />
              Load Next
            </Button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );

  const maximizeButton = (
    <Button
      variant="outline"
      size="icon"
      className="h-11 w-11 shrink-0"
      aria-label="Maximize field"
      title="Maximize field"
      onClick={() => { void maximize.enter(); }}
    >
      <Expand className="w-5 h-5" />
    </Button>
  );

  const moreMenu = (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="icon" className="h-11 w-11 shrink-0" aria-label="More controls" title="More">
          <MoreHorizontal className="w-5 h-5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(92vw,20rem)] space-y-3" data-testid="gameday-more">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">Connection</span>
          {connectionBadge}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {qbSelector}
          {surfaceControls}
        </div>
        <Button variant="outline" className="h-11 w-full justify-start gap-2" onClick={() => setShowDriveQueue(true)}>
          <ListOrdered className="w-4 h-4" />
          Drive queue{driveQueue.length > 0 ? ` (${driveQueue.length})` : ''}
        </Button>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="h-11 px-3 text-xs" onClick={mirrorPlay}>
            ⇄ FLIP
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            className="h-12 gap-2"
            onClick={() => setShowVideoShare(true)}
          >
            <Share2 className="w-4 h-4" />
            Share
          </Button>
        </div>
        <div className="flex items-center gap-2 bg-background rounded-lg px-3 py-2 border">
          <span className="text-xs text-muted-foreground">Speed</span>
          <Slider
            value={[animationSpeed]}
            onValueChange={([v]) => setAnimationSpeed(v)}
            min={0.25}
            max={2}
            step={0.25}
            className="w-20"
          />
          <span className="text-sm font-mono w-8">{animationSpeed}x</span>
        </div>
        <div className="flex items-center gap-2 px-2">
          <Switch checked={animationLoop} onCheckedChange={setAnimationLoop} />
          <span className="text-xs">Loop</span>
        </div>
      </PopoverContent>
    </Popover>
  );

  // Desktop / tablet keep every control in view; phones get one row
  // (formation, play, clock, maximize, More) and the rest moves into More.
  const topBar = compact ? (
    <div
      className={cn('shrink-0 p-2 border-b bg-card flex items-center gap-1.5', railLayout ? 'flex-wrap' : 'flex-nowrap')}
      data-testid="gameday-topbar"
    >
      <div className={cn(railLayout ? 'basis-full' : 'min-w-0 flex-1')}>{formationSelect}</div>
      <div className={cn(railLayout ? 'basis-full' : 'min-w-0 flex-1')}>{playSelect}</div>
      {railLayout && <div className="flex-1" />}
      {shotClockEl}
      {maximizeButton}
      {moreMenu}
    </div>
  ) : (
    <div className="shrink-0 p-2 border-b bg-card flex items-center gap-2 flex-wrap" data-testid="gameday-topbar">
      <div className="mr-2">{connectionBadge}</div>
      {formationSelect}
      {playSelect}
      {qbSelector}
      {surfaceControls}
      <div className="flex-1" />
      {shotClockEl}
      <Button variant="outline" size="sm" className="gap-1 h-11 min-w-11" onClick={() => setShowDriveQueue(true)} aria-label="Drive queue">
        <ListOrdered className="w-4 h-4" />
        {driveQueue.length > 0 && <span className="text-xs">({driveQueue.length})</span>}
      </Button>
      {maximizeButton}
    </div>
  );

  const animBar = compact ? (
    <div className="shrink-0 p-2 bg-muted/50 border-t" data-testid="gameday-animbar">
      <div className="flex items-center justify-center gap-1.5 flex-wrap">
        <Button
          size="lg"
          variant={isAnimating ? 'destructive' : 'default'}
          className={cn('h-12 gap-2 text-lg font-bold', compact ? 'px-4' : 'px-6')}
          onClick={() => {
            if (isAnimating) {
              setIsAnimating(false);
            } else {
              if (animationProgress >= 1) {
                setAnimationProgress(0);
                setPlayerProgress({});
              }
              setIsAnimating(true);
            }
          }}
        >
          {isAnimating ? <Pause className="w-6 h-6" /> : <PlayIcon className="w-6 h-6" />}
          {isAnimating ? 'STOP' : 'SHOW'}
        </Button>
        <Button variant="outline" size="icon" className="h-11 w-11" onClick={() => {
          setAnimationProgress(0);
          setPlayerProgress({});
        }}>
          <RotateCcw className="w-5 h-5" />
        </Button>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="outline" size="icon" className="h-11 w-11" onClick={handleUndo} disabled={undoStack.current.length === 0}>
              <Undo2 className="w-5 h-5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Undo ({undoStack.current.length})</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="outline" size="icon" className="h-11 w-11" onClick={handleRedo} disabled={redoStack.current.length === 0}>
              <Redo2 className="w-5 h-5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Redo ({redoStack.current.length})</TooltipContent>
        </Tooltip>
        <Button variant="outline" size="icon" className="h-11 w-11" onClick={replayLast}>
          <Repeat className="w-5 h-5" />
        </Button>
        <WhiteboardSettingsPanel compact />
      </div>
    </div>
  ) : (
    <div className="shrink-0 p-2 bg-muted/50 border-t">
      <div className="flex items-center justify-center gap-2 flex-wrap">
        <Button
          size="lg"
          variant={isAnimating ? 'destructive' : 'default'}
          className={cn('h-12 gap-2 text-lg font-bold', compact ? 'px-4' : 'px-6')}
          onClick={() => {
            if (isAnimating) {
              setIsAnimating(false);
            } else {
              if (animationProgress >= 1) {
                setAnimationProgress(0);
                setPlayerProgress({});
              }
              setIsAnimating(true);
            }
          }}
        >
          {isAnimating ? <Pause className="w-6 h-6" /> : <PlayIcon className="w-6 h-6" />}
          {isAnimating ? 'STOP' : 'SHOW'}
        </Button>
        <Button variant="outline" size="icon" className="h-11 w-11" onClick={() => {
          setAnimationProgress(0);
          setPlayerProgress({});
        }}>
          <RotateCcw className="w-5 h-5" />
        </Button>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="outline" size="icon" className="h-11 w-11" onClick={handleUndo} disabled={undoStack.current.length === 0}>
              <Undo2 className="w-5 h-5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Undo ({undoStack.current.length})</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="outline" size="icon" className="h-11 w-11" onClick={handleRedo} disabled={redoStack.current.length === 0}>
              <Redo2 className="w-5 h-5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Redo ({redoStack.current.length})</TooltipContent>
        </Tooltip>
        <Button variant="outline" size="icon" className="h-11 w-11" onClick={replayLast}>
          <Repeat className="w-5 h-5" />
        </Button>
        <Button variant="outline" size="sm" className="h-11 px-3 text-xs" onClick={mirrorPlay}>
          ⇄ FLIP
        </Button>
        <div className="flex items-center gap-2 bg-background rounded-lg px-3 py-2 border">
          <span className="text-xs text-muted-foreground">Speed</span>
          <Slider
            value={[animationSpeed]}
            onValueChange={([v]) => setAnimationSpeed(v)}
            min={0.25}
            max={2}
            step={0.25}
            className="w-20"
          />
          <span className="text-sm font-mono w-8">{animationSpeed}x</span>
        </div>
        <div className="flex items-center gap-2 px-2">
          <Switch checked={animationLoop} onCheckedChange={setAnimationLoop} />
          <span className="text-xs">Loop</span>
        </div>
        <Button 
          variant="outline" 
          size="sm" 
          className="h-12 gap-2"
          onClick={() => setShowVideoShare(true)}
        >
          <Share2 className="w-4 h-4" />
          Share
        </Button>
        <WhiteboardSettingsPanel compact />
      </div>
    </div>
  );

  const bottomBar = (
    <div className="shrink-0 p-2 border-t bg-card">
      <div className="flex items-center gap-2">
        {/* Playbook */}
        <Sheet open={showPlaybook} onOpenChange={setShowPlaybook}>
          <SheetTrigger asChild>
            <Button variant="outline" className="gap-1 h-11">
              <Layers className="w-4 h-4" />
              Plays
            </Button>
          </SheetTrigger>
          <SheetContent side="bottom" className="h-[50vh]">
            <SheetHeader>
              <SheetTitle>Playbook</SheetTitle>
            </SheetHeader>
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2 overflow-y-auto">
              {currentPlays.map(p => (
                <Button
                  key={p.id}
                  variant="outline"
                  className="justify-start h-auto py-3 flex-col items-start"
                  onClick={() => {
                    loadPlay(p);
                    setShowPlaybook(false);
                  }}
                >
                  <span className="font-bold">{p.name}</span>
                  <span className="text-xs text-muted-foreground">{p.category}</span>
                </Button>
              ))}
            </div>
          </SheetContent>
        </Sheet>

        {/* Spacer */}
        <div className="flex-1" />

        {/* RUN PLAY - Main Action */}
        <Button
          size="lg"
          className="h-12 px-8 gap-2 text-lg font-bold bg-green-600 hover:bg-green-700"
          onClick={runPlay}
          disabled={positions.length === 0}
        >
          <Target className="w-5 h-5" />
          BREAK!
        </Button>

        {/* Add to Queue */}
        <Button
          variant="outline"
          size="sm"
          className="h-11"
          onClick={() => {
            if (selectedPlay || selectedFormation) {
              addToDriveQueue({
                id: crypto.randomUUID(),
                name: selectedPlay?.name || selectedFormation?.name || 'Custom',
                formation: selectedFormation || undefined,
                play: selectedPlay || undefined,
              });
            }
          }}
        >
          + Queue
        </Button>
      </div>
    </div>
  );

  const fieldNode = (
    <ZoomableField className="h-full w-full" fitAspect={compact || maximize.maximized ? FIELD_ASPECT : undefined}>
      <div className={cn('w-full h-full flex items-center justify-center', compact || maximize.maximized ? 'max-w-none' : deviceType === 'tablet' ? 'max-w-2xl' : 'max-w-lg')}>
        <FootballField
          positions={positions}
          routes={routes}
          drawings={drawings}
          onPositionDrag={(index, x, y) => {
            setPositions(prev => {
              const updated = [...prev];
              updated[index] = { ...updated[index], x, y };
              return updated;
            });
          }}
          onPositionDoubleClick={handlePositionDoubleClick}
          onPositionLongPress={handlePositionLongPress}
          animationProgress={animationProgress}
          playerProgress={playerProgress}
          routeSpeeds={routeSpeeds}
          readonly={isAnimating}
          surface={surface}
          shadowDefense={shadow.enabled && surface === 'football' && playType === 'offense' ? { coverage: shadow.coverage } : null}
        />
      </div>
    </ZoomableField>
  );

  const fieldArea = (
    <div
      className={cn('relative flex-1 min-h-0 min-w-0 overflow-hidden', maximize.maximized ? 'p-0' : deviceType === 'tablet' ? 'p-4' : 'p-2')}
      data-testid="gameday-field-area"
    >
      {fieldNode}
      {maximize.maximized && (
        <>
          <Button
            variant="secondary"
            size="icon"
            className="absolute left-2 top-2 z-30 h-11 w-11 rounded-full shadow-lg"
            aria-label="Exit maximized view"
            title="Exit maximized view"
            onClick={() => { void maximize.exit(); }}
            style={{ marginTop: 'env(safe-area-inset-top)', marginLeft: 'env(safe-area-inset-left)' }}
          >
            <Shrink className="w-5 h-5" />
          </Button>
          <Button
            size="lg"
            variant={isAnimating ? 'destructive' : 'default'}
            className="absolute bottom-3 left-2 z-30 h-12 gap-2 rounded-full px-5 font-bold shadow-lg"
            aria-label={isAnimating ? 'Stop the play' : 'Show the play'}
            onClick={togglePlay}
            style={{ marginBottom: 'env(safe-area-inset-bottom)', marginLeft: 'env(safe-area-inset-left)' }}
          >
            {isAnimating ? <Pause className="w-5 h-5" /> : <PlayIcon className="w-5 h-5" />}
            {isAnimating ? 'STOP' : 'SHOW'}
          </Button>
        </>
      )}
    </div>
  );

  const pinnedStrip = (
    <div className="shrink-0 px-2 pt-1">
      <PinnedPlaysStrip
        onPlaySelect={(play) => loadPlay(play)}
        activePlayId={selectedPlay?.id}
        compact={compact}
      />
    </div>
  );

  return (
    <div
      className={cn(
        'bg-background',
        maximize.maximized ? 'fixed inset-0 z-50 flex flex-col' : 'h-full flex',
        !maximize.maximized && (railLayout ? 'flex-row' : 'flex-col'),
      )}
      data-testid="gameday-board"
      data-maximized={maximize.maximized ? 'true' : 'false'}
      data-layout={maximize.maximized ? 'maximized' : railLayout ? 'rail' : compact ? 'phone' : 'wide'}
    >
      {maximize.maximized ? (
        fieldArea
      ) : railLayout ? (
        <>
          {fieldArea}
          <div className="flex w-[300px] shrink-0 flex-col overflow-y-auto border-l bg-card" data-testid="gameday-rail">
            {railHeader}
            {pinnedStrip}
            {topBar}
            {animBar}
            {bottomBar}
          </div>
        </>
      ) : (
        <>
          {pinnedStrip}
          {topBar}
          {fieldArea}
          {animBar}
          {bottomBar}
        </>
      )}

      {driveQueueSheet}

      {/* Outcome Dialog */}
      <Dialog open={showOutcomeDialog} onOpenChange={setShowOutcomeDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Play Result</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2 py-4">
            <Button 
              className="h-16 text-lg gap-2 bg-green-600 hover:bg-green-700"
              onClick={() => logOutcome('success')}
            >
              <CheckCircle className="w-6 h-6" />
              Success
            </Button>
            <Button 
              className="h-16 text-lg gap-2 bg-yellow-600 hover:bg-yellow-700"
              onClick={() => logOutcome('incomplete')}
            >
              <XCircle className="w-6 h-6" />
              Incomplete
            </Button>
            <Button 
              className="h-16 text-lg gap-2 bg-blue-600 hover:bg-blue-700"
              onClick={() => logOutcome('touchdown')}
            >
              <ArrowUpCircle className="w-6 h-6" />
              TD!
            </Button>
            <Button 
              className="h-16 text-lg gap-2 bg-red-600 hover:bg-red-700"
              onClick={() => logOutcome('interception')}
            >
              <ArrowDownCircle className="w-6 h-6" />
              INT
            </Button>
            <Button 
              variant="outline"
              className="h-12 col-span-2"
              onClick={() => logOutcome('no_gain')}
            >
              No Gain
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      
      {/* Video Share Dialog */}
      <VideoShareDialog
        open={showVideoShare}
        onOpenChange={setShowVideoShare}
        fieldRef={fieldRef as React.RefObject<SVGSVGElement>}
        playName={selectedPlay?.name || selectedFormation?.name || 'play'}
        onStartAnimation={() => {
          setAnimationProgress(0);
          setPlayerProgress({});
          setIsAnimating(true);
        }}
        onStopAnimation={() => setIsAnimating(false)}
        animationDuration={3000 / animationSpeed}
      />

      {/* Player Assignment Dialog */}
      <PlayerAssignment
        open={showPlayerAssignment}
        onOpenChange={setShowPlayerAssignment}
        players={players}
        position={selectedPositionIndex !== undefined ? positions[selectedPositionIndex] : null}
        onAssign={handlePlayerAssign}
      />
    </div>
  );
}
