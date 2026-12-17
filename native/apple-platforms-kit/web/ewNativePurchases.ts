/** Settings and purchase-screen restores use the same registered production component contract. */
type RestoreResult = { active: boolean; count: number; rejectedCount?: number };
export type NativePurchaseReconciler = {
  setAttribute(name: string, value: string): void;
  storeKit?: unknown;
  getAuthHeaders?: () => Promise<Record<string, string>>;
  restoreTransactions(): Promise<RestoreResult>;
};

export async function restoreNativePurchases(options: {
  memberId: string; tenant: string; apiBase: string;
  getAuthHeaders: () => Promise<Record<string, string>>;
  loadKit: () => Promise<unknown | null>;
  loadReconciler: () => Promise<NativePurchaseReconciler>;
}): Promise<RestoreResult> {
  if (!options.memberId) throw new Error('Sign in to restore purchases.');
  // Revalidate before loading any native adapter; the component revalidates again before StoreKit and each batch.
  await options.getAuthHeaders();
  const element = await options.loadReconciler();
  if (typeof element.restoreTransactions !== 'function') throw new Error('Restore is unavailable in this build.');
  element.setAttribute('tenant', options.tenant);
  element.setAttribute('api-base', options.apiBase);
  element.setAttribute('client-ref', options.memberId);
  element.setAttribute('account-token', options.memberId);
  element.getAuthHeaders = options.getAuthHeaders;
  const kit = await options.loadKit();
  if (!kit) throw new Error('Purchases are unavailable.');
  element.storeKit = kit;
  return element.restoreTransactions();
}
