import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useDeviceType } from '@/hooks/useDeviceType';
import {
  Move, Route, Play, Pause, Pencil,
  Swords, Shield, Maximize, Minimize, MoreHorizontal,
  Save, Trash2, Undo2, Redo2, BookOpen, Settings,
  AlignVerticalSpaceAround, Layers,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import { FieldPosition, PlayType } from '@/types/playbook';
import { RouteTemplate } from '@/data/routeLibrary';
import { useVisibleRoutes, useVisiblePresetFormations } from '@/hooks/useVisibleContent';
import { PresetFormation } from '@/lib/presetFormations';
import { needsDarkText, positionColor, surfaceFormations, surfacePalette, type SurfaceId } from '@/lib/surfaces';
import type { CoverageId } from '@/lib/shadowDefense';
import { SurfaceSelector } from './SurfaceSelector';
import { ShadowDefenseControls } from './DefensiveOverlay';

export type WhiteboardMode = 'position' | 'route' | 'animate' | 'draw';

interface MobileWhiteboardToolbarProps {
  mode: WhiteboardMode;
  onModeChange: (mode: WhiteboardMode) => void;
  playType: PlayType;
  onPlayTypeChange: (type: PlayType) => void;
  hasPositions: boolean;
  hasRoutes: boolean;
  isAnimating: boolean;
  onPlayPause: () => void;
  onReset: () => void;
  onSave: () => void;
  onClear: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  undoCount?: number;
  redoCount?: number;
  onOpenPlaybook: () => void;
  onOpenSettings: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  // Position mode
  currentPositions: FieldPosition[];
  onPositionAdd: (position: string) => void;
  // Route mode
  selectedRoute: RouteTemplate | null;
  onRouteSelect: (route: RouteTemplate | null) => void;
  // Draw mode
  drawingColor: string;
  onDrawingColorChange: (color: string) => void;
  onClearDrawings: () => void;
  // Presets
  onPresetFormation?: (preset: PresetFormation) => void;
  // Playing surface (default: football)
  surface?: SurfaceId;
  onSurfaceChange?: (surface: SurfaceId) => void;
  teamDefaultSurface?: SurfaceId;
  // Shadow defense (offense on the football field only)
  shadowDefense?: {
    enabled: boolean;
    onEnabledChange: (enabled: boolean) => void;
    coverage: CoverageId;
    onCoverageChange: (coverage: CoverageId) => void;
  };
}

const MODE_CONFIG = [
  { mode: 'position' as const, icon: Move, label: 'Position', shortLabel: 'Pos' },
  { mode: 'route' as const, icon: Route, label: 'Route', shortLabel: 'Route' },
  { mode: 'draw' as const, icon: Pencil, label: 'Draw', shortLabel: 'Draw' },
];

const DRAWING_COLORS = ['#FF1493', '#FFD700', '#00FF00', '#00BFFF', '#FF4444', '#FFFFFF'];

export function MobileWhiteboardToolbar({
  mode,
  onModeChange,
  playType,
  onPlayTypeChange,
  hasPositions,
  hasRoutes,
  isAnimating,
  onPlayPause,
  onReset,
  onSave,
  onClear,
  onUndo,
  onRedo,
  undoCount = 0,
  redoCount = 0,
  onOpenPlaybook,
  onOpenSettings,
  isFullscreen,
  onToggleFullscreen,
  currentPositions,
  onPositionAdd,
  selectedRoute,
  onRouteSelect,
  drawingColor,
  onDrawingColorChange,
  onClearDrawings,
  onPresetFormation,
  surface = 'football',
  onSurfaceChange,
  teamDefaultSurface,
  shadowDefense,
}: MobileWhiteboardToolbarProps) {
  const deviceType = useDeviceType();
  const isTablet = deviceType === 'tablet';
  const { routes: visibleRoutes } = useVisibleRoutes();
  const presetFormations = useVisiblePresetFormations();
  
  // Button sizing
  const btnH = 'h-11'; // 44px tap targets on every touch layout
  const iconSize = isTablet ? 'w-5 h-5' : 'w-4 h-4';
  const textSize = isTablet ? 'text-sm' : 'text-xs';
  
  const positions = surfacePalette(surface, playType);
  const placedPositions = currentPositions.map(p => p.position);
  const showShadow = !!shadowDefense && surface === 'football' && playType === 'offense';

  const surfaceControls = (
    <>
      {onSurfaceChange && (
        <SurfaceSelector surface={surface} onChange={onSurfaceChange} teamDefault={teamDefaultSurface} className="h-11" />
      )}
      {showShadow && shadowDefense && (
        <ShadowDefenseControls
          enabled={shadowDefense.enabled}
          onEnabledChange={shadowDefense.onEnabledChange}
          coverage={shadowDefense.coverage}
          onCoverageChange={shadowDefense.onCoverageChange}
        />
      )}
    </>
  );

  return (
    <div className="bg-card border-b">
    <div className="flex items-center gap-1.5 px-2 py-1.5 overflow-x-auto">
      {/* Playing surface + shadow defense live in the second row below so PLAY never scrolls off. */}
      {/* Offense/Defense Toggle (football only: other sports use one palette) */}
      <div className={cn('flex rounded-lg overflow-hidden border shrink-0', surface !== 'football' && 'hidden')}>
        <Button
          variant={playType === 'offense' ? 'default' : 'ghost'}
          size="sm"
          className={cn(btnH, 'px-2 rounded-none gap-1', textSize)}
          onClick={() => onPlayTypeChange('offense')}
        >
          <Swords className={iconSize} />
          {isTablet && 'OFF'}
        </Button>
        <Button
          variant={playType === 'defense' ? 'default' : 'ghost'}
          size="sm"
          className={cn(btnH, 'px-2 rounded-none border-l gap-1', textSize)}
          onClick={() => onPlayTypeChange('defense')}
        >
          <Shield className={iconSize} />
          {isTablet && 'DEF'}
        </Button>
      </div>

      {/* Mode Selector — inline on tablet, dropdown on phone */}
      {isTablet ? (
        <div className="flex gap-1 shrink-0">
          {MODE_CONFIG.map(({ mode: m, icon: Icon, label }) => (
            <Button
              key={m}
              variant={mode === m ? 'default' : 'outline'}
              size="sm"
              className={cn(btnH, 'gap-1.5 px-3', textSize)}
              onClick={() => onModeChange(m)}
            >
              <Icon className={iconSize} />
              {label}
            </Button>
          ))}
        </div>
      ) : (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button aria-label="Whiteboard mode" variant="outline" size="sm" className={cn(btnH, 'gap-1.5 px-2', textSize)}>
              {(() => {
                const cfg = MODE_CONFIG.find(c => c.mode === mode);
                const Icon = cfg?.icon || Move;
                return <><Icon className={iconSize} />{cfg?.shortLabel}</>;
              })()}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-40">
            {MODE_CONFIG.map(({ mode: m, icon: Icon, label }) => (
              <DropdownMenuItem
                key={m}
                onClick={() => onModeChange(m)}
                className={cn(mode === m && 'bg-accent font-semibold')}
              >
                <Icon className="w-4 h-4 mr-2" />
                {label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      {/* Tools Dropdown — mode-specific content */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button aria-label="Whiteboard tools" variant="outline" size="sm" className={cn(btnH, 'min-w-11 gap-1.5 px-2 shrink-0', textSize)}>
            <Layers className={iconSize} />
            {isTablet && 'Tools'}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56 max-h-[60vh] overflow-y-auto">
          {/* Position tools */}
          {mode === 'position' && (
            <>
              <DropdownMenuLabel className="text-xs">Add Player</DropdownMenuLabel>
              <div className="grid grid-cols-3 gap-1 p-2">
                {positions.map(pos => {
                  const isPlaced = placedPositions.includes(pos);
                  return (
                    <button
                      key={pos}
                      onClick={() => !isPlaced && onPositionAdd(pos)}
                      disabled={isPlaced}
                      className={cn(
                        'rounded-lg py-2 text-xs font-bold border transition-all',
                        isPlaced ? 'opacity-30 cursor-not-allowed' : 'hover:scale-105 active:scale-95'
                      )}
                      style={{
                        backgroundColor: positionColor(pos),
                        color: needsDarkText(pos) ? '#000' : '#FFF',
                        borderColor: isPlaced ? '#22c55e' : 'transparent',
                      }}
                    >
                      {pos}
                    </button>
                  );
                })}
              </div>
              
              {onPresetFormation && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger>
                      <AlignVerticalSpaceAround className="w-4 h-4 mr-2" />
                      Preset Formations
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent className="w-48">
                      {surfaceFormations(surface, playType, presetFormations).map(f => (
                        <DropdownMenuItem key={f.id} onClick={() => onPresetFormation(f)}>
                          <span className="font-medium">{f.name}</span>
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                </>
              )}
            </>
          )}

          {/* Route tools */}
          {mode === 'route' && (
            <>
              <DropdownMenuLabel className="text-xs">Select Route → Tap Player</DropdownMenuLabel>
              <div className="grid grid-cols-2 gap-1 p-2">
                {visibleRoutes.map(route => (
                  <button
                    key={route.id}
                    onClick={() => onRouteSelect(selectedRoute?.id === route.id ? null : route)}
                    className={cn(
                      'rounded-lg py-1.5 px-2 text-xs font-medium border-2 transition-all text-left',
                      selectedRoute?.id === route.id
                        ? 'border-orange-500 bg-orange-500/20'
                        : 'border-transparent bg-muted/50 hover:bg-muted'
                    )}
                  >
                    <span style={{ color: route.color }}>●</span> {route.name}
                  </button>
                ))}
              </div>
              {selectedRoute && (
                <div className="px-2 pb-2">
                  <p className="text-xs text-orange-500 font-medium">✓ {selectedRoute.name} — now tap a player</p>
                </div>
              )}
            </>
          )}

          {/* Draw tools */}
          {mode === 'draw' && (
            <>
              <DropdownMenuLabel className="text-xs">Drawing Color</DropdownMenuLabel>
              <div className="flex gap-2 p-2">
                {DRAWING_COLORS.map(color => (
                  <button
                    key={color}
                    onClick={() => onDrawingColorChange(color)}
                    className={cn(
                      'w-8 h-8 rounded-full border-2 transition-transform',
                      drawingColor === color ? 'scale-110 border-foreground ring-2 ring-foreground/30' : 'border-transparent'
                    )}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onClearDrawings}>
                <Trash2 className="w-4 h-4 mr-2" />
                Clear All Drawings
              </DropdownMenuItem>
            </>
          )}

          {/* Common tools */}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={onOpenPlaybook}>
            <BookOpen className="w-4 h-4 mr-2" />
            Playbook
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Undo/Redo — shown inline on tablet */}
      {isTablet && (
        <div className="flex gap-0.5 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            className={cn(btnH, 'w-10 p-0')}
            onClick={onUndo}
            disabled={!onUndo || undoCount === 0}
          >
            <Undo2 className={iconSize} />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className={cn(btnH, 'w-10 p-0')}
            onClick={onRedo}
            disabled={!onRedo || redoCount === 0}
          >
            <Redo2 className={iconSize} />
          </Button>
        </div>
      )}

      {/* Spacer */}
      <div className="flex-1 min-w-2" />

      {/* BIG PLAY BUTTON */}
      <Button
        size={isTablet ? 'lg' : 'default'}
        className={cn(
          'gap-2 font-bold shrink-0',
          isTablet ? 'h-12 px-6 text-base' : 'h-11 px-4 text-sm',
          isAnimating
            ? 'bg-destructive hover:bg-destructive/90 text-destructive-foreground'
            : 'bg-green-600 hover:bg-green-700 text-white'
        )}
        onClick={onPlayPause}
        disabled={!hasRoutes}
      >
        {isAnimating ? (
          <><Pause className={isTablet ? 'w-6 h-6' : 'w-5 h-5'} />STOP</>
        ) : (
          <><Play className={isTablet ? 'w-6 h-6' : 'w-5 h-5'} />PLAY</>
        )}
      </Button>

      {/* More Menu */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button aria-label="More whiteboard actions" variant="outline" size="sm" className={cn(btnH, 'w-11 p-0 shrink-0')}>
            <MoreHorizontal className={iconSize} />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          {/* Undo/Redo on phone */}
          {!isTablet && (
            <>
              <DropdownMenuItem onClick={onUndo} disabled={!onUndo || undoCount === 0}>
                <Undo2 className="w-4 h-4 mr-2" />
                Undo {undoCount > 0 && `(${undoCount})`}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onRedo} disabled={!onRedo || redoCount === 0}>
                <Redo2 className="w-4 h-4 mr-2" />
                Redo {redoCount > 0 && `(${redoCount})`}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem onClick={onSave} disabled={!hasPositions}>
            <Save className="w-4 h-4 mr-2" />
            Save {hasRoutes ? 'Play' : 'Formation'}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onReset}>
            🔄 Reset Animation
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onClear}>
            <Trash2 className="w-4 h-4 mr-2" />
            Clear All
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={onOpenSettings}>
            <Settings className="w-4 h-4 mr-2" />
            Settings
          </DropdownMenuItem>
          {onToggleFullscreen && (
            <DropdownMenuItem onClick={onToggleFullscreen}>
              {isFullscreen ? <Minimize className="w-4 h-4 mr-2" /> : <Maximize className="w-4 h-4 mr-2" />}
              {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
    {(onSurfaceChange || showShadow) && (
      <div className="flex items-center gap-1.5 px-2 pb-1.5 overflow-x-auto" data-testid="surface-row">
        {surfaceControls}
      </div>
    )}
    </div>
  );
}
