import { useState, useCallback, useRef } from 'react';
import { FieldPosition, PlayerRoute, DrawingPath } from '@/types/playbook';

export interface WhiteboardSnapshot {
  positions: FieldPosition[];
  routes: PlayerRoute[];
  drawings: DrawingPath[];
}

const MAX_HISTORY = 50;

export function useWhiteboardHistory(initial?: Partial<WhiteboardSnapshot>) {
  const [positions, setPositionsRaw] = useState<FieldPosition[]>(initial?.positions || []);
  const [routes, setRoutesRaw] = useState<PlayerRoute[]>(initial?.routes || []);
  const [drawings, setDrawingsRaw] = useState<DrawingPath[]>(initial?.drawings || []);

  const undoStack = useRef<WhiteboardSnapshot[]>([]);
  const redoStack = useRef<WhiteboardSnapshot[]>([]);
  // Force re-render when stack lengths change
  const [stackVersion, setStackVersion] = useState(0);

  const snapshot = useCallback((): WhiteboardSnapshot => ({
    positions: [...positions],
    routes: [...routes],
    drawings: [...drawings],
  }), [positions, routes, drawings]);

  // Push current state to undo before mutation
  const pushUndo = useCallback(() => {
    undoStack.current = [...undoStack.current.slice(-(MAX_HISTORY - 1)), {
      positions: [...positions],
      routes: [...routes],
      drawings: [...drawings],
    }];
    redoStack.current = []; // Clear redo on new action
    setStackVersion(v => v + 1);
  }, [positions, routes, drawings]);

  const setPositions: typeof setPositionsRaw = useCallback((updater) => {
    pushUndo();
    setPositionsRaw(updater);
  }, [pushUndo]);

  const setRoutes: typeof setRoutesRaw = useCallback((updater) => {
    pushUndo();
    setRoutesRaw(updater);
  }, [pushUndo]);

  const setDrawings: typeof setDrawingsRaw = useCallback((updater) => {
    pushUndo();
    setDrawingsRaw(updater);
  }, [pushUndo]);

  // Silent setters that don't push to undo (for dragging, animation, etc.)
  const setPositionsSilent = setPositionsRaw;
  const setRoutesSilent = setRoutesRaw;
  const setDrawingsSilent = setDrawingsRaw;

  const undo = useCallback(() => {
    if (undoStack.current.length === 0) return false;
    const prev = undoStack.current.pop()!;
    redoStack.current.push({
      positions: [...positions],
      routes: [...routes],
      drawings: [...drawings],
    });
    setPositionsRaw(prev.positions);
    setRoutesRaw(prev.routes);
    setDrawingsRaw(prev.drawings);
    setStackVersion(v => v + 1);
    return true;
  }, [positions, routes, drawings]);

  const redo = useCallback(() => {
    if (redoStack.current.length === 0) return false;
    const next = redoStack.current.pop()!;
    undoStack.current.push({
      positions: [...positions],
      routes: [...routes],
      drawings: [...drawings],
    });
    setPositionsRaw(next.positions);
    setRoutesRaw(next.routes);
    setDrawingsRaw(next.drawings);
    setStackVersion(v => v + 1);
    return true;
  }, [positions, routes, drawings]);

  const canUndo = undoStack.current.length > 0;
  const canRedo = redoStack.current.length > 0;
  const undoCount = undoStack.current.length;
  const redoCount = redoStack.current.length;

  // Restore full snapshot (e.g. loading a formation)
  const restoreSnapshot = useCallback((snap: WhiteboardSnapshot) => {
    pushUndo();
    setPositionsRaw(snap.positions);
    setRoutesRaw(snap.routes);
    setDrawingsRaw(snap.drawings);
  }, [pushUndo]);

  const clearAll = useCallback(() => {
    pushUndo();
    setPositionsRaw([]);
    setRoutesRaw([]);
    setDrawingsRaw([]);
  }, [pushUndo]);

  return {
    positions,
    routes,
    drawings,
    setPositions,
    setRoutes,
    setDrawings,
    setPositionsSilent,
    setRoutesSilent,
    setDrawingsSilent,
    undo,
    redo,
    canUndo,
    canRedo,
    undoCount,
    redoCount,
    snapshot,
    restoreSnapshot,
    clearAll,
    _stackVersion: stackVersion, // subscribe to re-render
  };
}
