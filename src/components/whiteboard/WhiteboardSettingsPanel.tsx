import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { Separator } from '@/components/ui/separator';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Settings, RotateCcw, Eye, Route, Handshake } from 'lucide-react';
import { useWhiteboardSettings } from '@/hooks/useWhiteboardSettings';
import { RouteVisualization } from '@/data/routeLibrary';

interface WhiteboardSettingsPanelProps {
  compact?: boolean;
}

export function WhiteboardSettingsPanel({ compact = false }: WhiteboardSettingsPanelProps) {
  const { settings, updateSetting, resetSettings } = useWhiteboardSettings();

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size={compact ? "sm" : "default"} className={compact ? "h-11 min-w-11 gap-2" : "gap-2"} aria-label="Whiteboard settings">
          <Settings className="w-4 h-4" />
          {!compact && "Settings"}
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-80">
        <SheetHeader>
          <SheetTitle className="flex items-center justify-between">
            Whiteboard Settings
            <Button variant="ghost" size="sm" onClick={resetSettings} className="gap-1 h-8">
              <RotateCcw className="w-3 h-3" />
              Reset
            </Button>
          </SheetTitle>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* Animation Settings */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              Animation
            </h3>
            
            <div className="flex items-center justify-between">
              <Label htmlFor="auto-start" className="text-sm">
                Auto-start Animation
              </Label>
              <Switch
                id="auto-start"
                checked={settings.autoStartAnimation}
                onCheckedChange={(checked) => updateSetting('autoStartAnimation', checked)}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="loop" className="text-sm">
                Loop Animation
              </Label>
              <Switch
                id="loop"
                checked={settings.loopAnimation}
                onCheckedChange={(checked) => updateSetting('loopAnimation', checked)}
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-sm">Default Speed</Label>
                <span className="text-xs text-muted-foreground">
                  {settings.defaultAnimationSpeed}x
                </span>
              </div>
              <Slider
                value={[settings.defaultAnimationSpeed]}
                onValueChange={([v]) => updateSetting('defaultAnimationSpeed', v)}
                min={0.25}
                max={2}
                step={0.25}
                className="w-full"
              />
            </div>
          </div>

          <Separator />

          {/* Route Visualization Settings */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
              <Route className="w-4 h-4" />
              Route Display
            </h3>

            <div className="space-y-2">
              <Label className="text-sm">Visualization Mode</Label>
              <Select
                value={settings.routeVisualization}
                onValueChange={(v) => updateSetting('routeVisualization', v as any)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="full">
                    <div className="flex items-center gap-2">
                      <Eye className="w-3 h-3" />
                      Full (Lines + Icons + Arrows)
                    </div>
                  </SelectItem>
                  <SelectItem value="lines-icons">
                    <div className="flex items-center gap-2">
                      <Route className="w-3 h-3" />
                      Lines + Moving Icons
                    </div>
                  </SelectItem>
                  <SelectItem value="lines-arrows">
                    <div className="flex items-center gap-2">
                      <Route className="w-3 h-3" />
                      Lines + Arrows Only
                    </div>
                  </SelectItem>
                  <SelectItem value="icons-only">
                    <div className="flex items-center gap-2">
                      <Eye className="w-3 h-3" />
                      Moving Icons Only
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="show-exchanges" className="text-sm flex items-center gap-2">
                <Handshake className="w-4 h-4" />
                Show Exchanges
              </Label>
              <Switch
                id="show-exchanges"
                checked={settings.showExchanges}
                onCheckedChange={(checked) => updateSetting('showExchanges', checked)}
              />
            </div>
          </div>

          <Separator />

          {/* Display Settings */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              Display
            </h3>

            <div className="flex items-center justify-between">
              <Label htmlFor="route-labels" className="text-sm">
                Show Route Labels
              </Label>
              <Switch
                id="route-labels"
                checked={settings.showRouteLabels}
                onCheckedChange={(checked) => updateSetting('showRouteLabels', checked)}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="read-progression" className="text-sm">
                Show Read Progression
              </Label>
              <Switch
                id="read-progression"
                checked={settings.showReadProgression}
                onCheckedChange={(checked) => updateSetting('showReadProgression', checked)}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="highlight-primary" className="text-sm">
                Highlight Primary Target
              </Label>
              <Switch
                id="highlight-primary"
                checked={settings.highlightPrimaryTarget}
                onCheckedChange={(checked) => updateSetting('highlightPrimaryTarget', checked)}
              />
            </div>
          </div>

          <Separator />

          {/* Game Day Settings */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              Game Day
            </h3>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-sm">Shot Clock Duration</Label>
                <span className="text-xs text-muted-foreground">
                  {settings.shotClockDuration}s
                </span>
              </div>
              <Slider
                value={[settings.shotClockDuration]}
                onValueChange={([v]) => updateSetting('shotClockDuration', v)}
                min={15}
                max={40}
                step={5}
                className="w-full"
              />
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
