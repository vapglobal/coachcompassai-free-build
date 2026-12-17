import { useState, useEffect, useCallback, useRef } from 'react';

type Orientation = 'portrait' | 'landscape';

interface UseFullscreenOrientationOptions {
  onEnterFullscreen?: () => void;
  onExitFullscreen?: () => void;
}

export function useFullscreenOrientation(
  containerRef: React.RefObject<HTMLElement>,
  options?: UseFullscreenOrientationOptions
) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [orientation, setOrientation] = useState<Orientation>('portrait');
  const [lockedOrientation, setLockedOrientation] = useState<Orientation | null>(null);

  // Detect current orientation
  useEffect(() => {
    const updateOrientation = () => {
      const isLandscape = window.innerWidth > window.innerHeight;
      setOrientation(isLandscape ? 'landscape' : 'portrait');
    };

    updateOrientation();
    window.addEventListener('resize', updateOrientation);
    window.addEventListener('orientationchange', updateOrientation);
    
    return () => {
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
    };
  }, []);

  // Listen for fullscreen changes
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isNowFullscreen = !!document.fullscreenElement;
      setIsFullscreen(isNowFullscreen);
      
      if (isNowFullscreen) {
        options?.onEnterFullscreen?.();
      } else {
        options?.onExitFullscreen?.();
        setLockedOrientation(null);
        // Unlock orientation if possible
        try {
          (screen.orientation as any)?.unlock?.();
        } catch (e) {
          // Orientation lock not supported
        }
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, [options]);

  // Enter fullscreen with optional orientation lock
  const enterFullscreen = useCallback(async (lockTo?: Orientation) => {
    if (!containerRef.current) return;
    
    try {
      await containerRef.current.requestFullscreen();
      
      if (lockTo) {
        setLockedOrientation(lockTo);
        try {
          const orientationType = lockTo === 'landscape' 
            ? 'landscape-primary' 
            : 'portrait-primary';
          await (screen.orientation as any)?.lock?.(orientationType);
        } catch (e) {
          // Orientation lock not supported or denied
          console.log('Orientation lock not supported');
        }
      }
    } catch (e) {
      console.log('Fullscreen request failed');
    }
  }, [containerRef]);

  // Exit fullscreen
  const exitFullscreen = useCallback(async () => {
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch (e) {
        console.log('Exit fullscreen failed');
      }
    }
  }, []);

  // Toggle fullscreen
  const toggleFullscreen = useCallback(async (lockTo?: Orientation) => {
    if (isFullscreen) {
      await exitFullscreen();
    } else {
      await enterFullscreen(lockTo);
    }
  }, [isFullscreen, enterFullscreen, exitFullscreen]);

  return {
    isFullscreen,
    orientation,
    lockedOrientation,
    enterFullscreen,
    exitFullscreen,
    toggleFullscreen,
    isLandscape: orientation === 'landscape',
    isPortrait: orientation === 'portrait',
  };
}
