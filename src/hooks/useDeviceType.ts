import { useState, useEffect } from 'react';

export type DeviceType = 'phone' | 'tablet' | 'desktop';

const PHONE_MAX = 767;
const TABLET_MAX = 1199;

function getDeviceType(width: number): DeviceType {
  if (width <= PHONE_MAX) return 'phone';
  if (width <= TABLET_MAX) return 'tablet';
  return 'desktop';
}

export function useDeviceType(): DeviceType {
  const [deviceType, setDeviceType] = useState<DeviceType>(() => 
    typeof window !== 'undefined' ? getDeviceType(window.innerWidth) : 'desktop'
  );

  useEffect(() => {
    const onResize = () => setDeviceType(getDeviceType(window.innerWidth));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return deviceType;
}

export function useIsTablet(): boolean {
  return useDeviceType() === 'tablet';
}
