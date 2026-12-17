import { useCallback, useState } from 'react';
import { DEFAULT_COVERAGE, isCoverageId, type CoverageId } from '@/lib/shadowDefense';

const KEY = 'coachcompass:shadow-defense-coverage';

function readCoverage(): CoverageId {
  try {
    const raw = localStorage.getItem(KEY);
    return isCoverageId(raw) ? raw : DEFAULT_COVERAGE;
  } catch {
    return DEFAULT_COVERAGE;
  }
}

/** Show-defense toggle plus the chosen coverage (the coverage is remembered on this device). */
export function useShadowDefense() {
  const [enabled, setEnabled] = useState(false);
  const [coverage, setCoverageState] = useState<CoverageId>(readCoverage);

  const setCoverage = useCallback((next: CoverageId) => {
    setCoverageState(next);
    try {
      localStorage.setItem(KEY, next);
    } catch { /* not remembered */ }
  }, []);

  const toggle = useCallback(() => setEnabled((v) => !v), []);

  return { enabled, setEnabled, toggle, coverage, setCoverage };
}
