// EngineWare Apple platforms kit - passkeys (WebAuthn) for every tenant app (vendored; never edit a copy).
//
// One client for the browser and the iOS app:
//   - browser / remote-shell app: the platform's own WebAuthn prompt (navigator.credentials);
//   - bundled Capacitor app (page origin is not the tenant's https host): the kit's native plugin "EWPasskey"
//     (Phone/EWPasskeyPlugin.swift, ASAuthorization), which needs the Associated Domains entitlement
//     webcredentials:<relying party host> stamped by the global pipeline.
// The tenant supplies only its transport (four calls to its own auth backend). Nothing biometric ever reaches this
// code: Face ID / Touch ID is checked by the device, and the server receives a signature it verifies against the
// public key it stored at enrolment.
import { Capacitor, registerPlugin } from '@capacitor/core';

/** WebAuthn JSON shapes (the same wire format @simplewebauthn and py_webauthn produce and accept). */
export interface PasskeyDescriptorJSON { id: string; type?: 'public-key'; transports?: string[] }
export interface PasskeyCreationOptionsJSON {
  rp: { id?: string; name: string };
  user: { id: string; name: string; displayName: string };
  challenge: string;
  pubKeyCredParams: { type: 'public-key'; alg: number }[];
  timeout?: number;
  excludeCredentials?: PasskeyDescriptorJSON[];
  authenticatorSelection?: Record<string, unknown>;
  attestation?: string;
  extensions?: Record<string, unknown>;
}
export interface PasskeyRequestOptionsJSON {
  challenge: string;
  rpId?: string;
  timeout?: number;
  allowCredentials?: PasskeyDescriptorJSON[];
  userVerification?: string;
  extensions?: Record<string, unknown>;
}
export interface PasskeyRegistrationJSON {
  id: string;
  rawId: string;
  type: 'public-key';
  authenticatorAttachment?: string;
  response: { clientDataJSON: string; attestationObject: string; transports?: string[] };
  clientExtensionResults: Record<string, unknown>;
}
export interface PasskeyAssertionJSON {
  id: string;
  rawId: string;
  type: 'public-key';
  authenticatorAttachment?: string;
  response: { clientDataJSON: string; authenticatorData: string; signature: string; userHandle?: string };
  clientExtensionResults: Record<string, unknown>;
}

/** The tenant's auth backend. Each call throws PasskeyError (or anything) on failure. */
export interface PasskeyTransport<TSession = unknown> {
  /** Signed-in caller only. Returns creation options (the server keeps the challenge). */
  registerOptions(input: { attachment?: 'platform' | 'cross-platform' }): Promise<PasskeyCreationOptionsJSON>;
  registerVerify(input: { response: PasskeyRegistrationJSON; nickname: string }): Promise<void>;
  /** Signed-out caller. Usernameless: the device shows its own passkey picker. */
  signInOptions(): Promise<PasskeyRequestOptionsJSON>;
  /** Returns whatever the tenant needs to start its session. */
  signInVerify(input: { response: PasskeyAssertionJSON }): Promise<TSession>;
}

export type PasskeyErrorCode = 'unsupported' | 'cancelled' | 'duplicate' | 'wrong_host' | 'failed';
export class PasskeyError extends Error {
  code: PasskeyErrorCode;
  constructor(code: PasskeyErrorCode, message?: string) {
    super(message || code);
    this.name = 'PasskeyError';
    this.code = code;
  }
}

interface EWPasskeyPlugin {
  isAvailable(): Promise<{ available: boolean }>;
  create(options: { json: string }): Promise<{ json: string }>;
  get(options: { json: string }): Promise<{ json: string }>;
}
const EWPasskey = registerPlugin<EWPasskeyPlugin>('EWPasskey');

// ---------------------------------------------------------------- base64url
export function b64uToBytes(s: string): Uint8Array {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const bin = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
export function bytesToB64u(buf: ArrayBuffer | Uint8Array): string {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < b.length; i++) bin += String.fromCharCode(b[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// ---------------------------------------------------------------- where can a passkey be used
/** 'native' = the kit plugin is in this app build; 'web' = the browser's WebAuthn; 'none' = neither. */
export function passkeySupport(): 'native' | 'web' | 'none' {
  try {
    if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('EWPasskey')) return 'native';
  } catch { /* not inside a Capacitor app */ }
  const w = typeof window !== 'undefined' ? window : undefined;
  if (w && typeof w.PublicKeyCredential === 'function' && w.navigator?.credentials && w.isSecureContext !== false) {
    // A bundled Capacitor page (capacitor://, or a local https alias) is not the relying party's origin, so the
    // web prompt would be refused there; only the native plugin works in that shell.
    try { if (Capacitor.isNativePlatform() && !/^https:$/.test(w.location.protocol)) return 'none'; } catch { /* web */ }
    return 'web';
  }
  return 'none';
}

/** What this device calls its biometric, from the user agent. Pure. */
export function biometricLabel(ua: string): string {
  const s = String(ua || '');
  if (/iPhone|iPad/.test(s)) return 'Face ID';
  if (/Mac OS X|Macintosh/.test(s)) return 'Touch ID';
  if (/Windows/.test(s)) return 'Windows Hello';
  if (/Android/.test(s)) return 'fingerprint or face unlock';
  return 'Face ID or fingerprint';
}

/** A short device name for the passkey row ("iPhone", "Windows PC"). Pure, never the raw user agent. */
export function deviceNickname(ua: string): string {
  const s = String(ua || '');
  if (/iPhone/.test(s)) return 'iPhone';
  if (/iPad/.test(s)) return 'iPad';
  if (/Mac OS X|Macintosh/.test(s)) return 'Mac';
  if (/Windows/.test(s)) return 'Windows PC';
  if (/Android/.test(s)) return 'Android phone';
  return 'This device';
}

// ---------------------------------------------------------------- ceremonies
function toPasskeyError(e: unknown): PasskeyError {
  if (e instanceof PasskeyError) return e;
  const name = (e as { name?: string })?.name || '';
  const code = (e as { code?: string })?.code || '';
  const msg = String((e as { message?: string })?.message || e || '');
  if (name === 'InvalidStateError' || code === 'duplicate') return new PasskeyError('duplicate', msg);
  if (name === 'NotAllowedError' || name === 'AbortError' || code === 'cancelled') return new PasskeyError('cancelled', msg);
  if (name === 'SecurityError' || code === 'wrong_host') return new PasskeyError('wrong_host', msg);
  if (name === 'NotSupportedError' || code === 'unsupported') return new PasskeyError('unsupported', msg);
  return new PasskeyError('failed', msg);
}

const descriptors = (list?: PasskeyDescriptorJSON[]) =>
  (list || []).map((d) => ({ type: 'public-key' as const, id: b64uToBytes(d.id), transports: d.transports as AuthenticatorTransport[] | undefined }));

/** Create a passkey on this device from the server's options. Returns the JSON the server verifies. */
export async function createPasskey(options: PasskeyCreationOptionsJSON): Promise<PasskeyRegistrationJSON> {
  const mode = passkeySupport();
  try {
    if (mode === 'native') return JSON.parse((await EWPasskey.create({ json: JSON.stringify(options) })).json);
    if (mode === 'none') throw new PasskeyError('unsupported');
    const cred = (await navigator.credentials.create({
      publicKey: {
        ...(options as unknown as PublicKeyCredentialCreationOptions),
        challenge: b64uToBytes(options.challenge),
        user: { ...options.user, id: b64uToBytes(options.user.id) },
        excludeCredentials: descriptors(options.excludeCredentials),
      },
    })) as PublicKeyCredential | null;
    if (!cred) throw new PasskeyError('cancelled');
    const r = cred.response as AuthenticatorAttestationResponse;
    const id = bytesToB64u(cred.rawId);
    return {
      id,
      rawId: id,
      type: 'public-key',
      authenticatorAttachment: (cred as { authenticatorAttachment?: string }).authenticatorAttachment || undefined,
      response: {
        clientDataJSON: bytesToB64u(r.clientDataJSON),
        attestationObject: bytesToB64u(r.attestationObject),
        transports: typeof r.getTransports === 'function' ? r.getTransports() : undefined,
      },
      clientExtensionResults: (cred.getClientExtensionResults?.() || {}) as Record<string, unknown>,
    };
  } catch (e) {
    throw toPasskeyError(e);
  }
}

/** Ask this device for a passkey assertion from the server's options. Returns the JSON the server verifies. */
export async function getPasskey(options: PasskeyRequestOptionsJSON): Promise<PasskeyAssertionJSON> {
  const mode = passkeySupport();
  try {
    if (mode === 'native') return JSON.parse((await EWPasskey.get({ json: JSON.stringify(options) })).json);
    if (mode === 'none') throw new PasskeyError('unsupported');
    const cred = (await navigator.credentials.get({
      publicKey: {
        ...(options as unknown as PublicKeyCredentialRequestOptions),
        challenge: b64uToBytes(options.challenge),
        allowCredentials: descriptors(options.allowCredentials),
      },
    })) as PublicKeyCredential | null;
    if (!cred) throw new PasskeyError('cancelled');
    const r = cred.response as AuthenticatorAssertionResponse;
    const id = bytesToB64u(cred.rawId);
    return {
      id,
      rawId: id,
      type: 'public-key',
      authenticatorAttachment: (cred as { authenticatorAttachment?: string }).authenticatorAttachment || undefined,
      response: {
        clientDataJSON: bytesToB64u(r.clientDataJSON),
        authenticatorData: bytesToB64u(r.authenticatorData),
        signature: bytesToB64u(r.signature),
        userHandle: r.userHandle && r.userHandle.byteLength ? bytesToB64u(r.userHandle) : undefined,
      },
      clientExtensionResults: (cred.getClientExtensionResults?.() || {}) as Record<string, unknown>,
    };
  } catch (e) {
    throw toPasskeyError(e);
  }
}

/** Enrol this device: options -> device prompt -> verify. The caller must already be signed in. */
export async function enrolPasskey(transport: PasskeyTransport, ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''): Promise<void> {
  if (passkeySupport() === 'none') throw new PasskeyError('unsupported');
  const options = await transport.registerOptions({ attachment: 'platform' });
  const response = await createPasskey(options);
  await transport.registerVerify({ response, nickname: `${biometricLabel(ua)} on ${deviceNickname(ua)}` });
}

/** Sign in with a passkey: options -> device prompt -> verify. Resolves with the tenant's session payload. */
export async function signInWithPasskey<T>(transport: PasskeyTransport<T>): Promise<T> {
  if (passkeySupport() === 'none') throw new PasskeyError('unsupported');
  const options = await transport.signInOptions();
  const response = await getPasskey(options);
  return transport.signInVerify({ response });
}

/** One plain sentence for the person, per failure. `bio` is biometricLabel(ua). */
export function passkeyErrorMessage(e: unknown, bio: string): string {
  const code = toPasskeyError(e).code;
  if (code === 'cancelled') return `${bio} was cancelled or timed out. Try again.`;
  if (code === 'duplicate') return 'This device already has a passkey for this account.';
  if (code === 'wrong_host') return 'Passkeys only work on the official site or in the app.';
  if (code === 'unsupported') return 'Passkeys are not available on this device or browser.';
  return 'The passkey was not accepted. Use your usual sign-in instead.';
}
