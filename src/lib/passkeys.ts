/** Passkeys (WebAuthn) en el navegador: registro e inicio de sesión sin contraseña. */
import { browserSupportsWebAuthn, startAuthentication, startRegistration } from "@simplewebauthn/browser";
import type { PublicKeyCredentialCreationOptionsJSON, PublicKeyCredentialRequestOptionsJSON } from "@simplewebauthn/browser";
import { api } from "./api";

export const passkeysSupported = () => browserSupportsWebAuthn();

export interface PasskeyInfo {
  id: string;
  name: string;
  device_type: string | null;
  backed_up: boolean;
  created_at: string;
  last_used_at: string | null;
}

export async function listPasskeys(): Promise<PasskeyInfo[]> {
  const { passkeys } = await api.get<{ passkeys: PasskeyInfo[] }>("/auth/passkeys");
  return passkeys;
}

export async function addPasskey(name: string): Promise<void> {
  const { options, challengeId } = await api.post<{ options: PublicKeyCredentialCreationOptionsJSON; challengeId: string }>("/auth/passkeys/register/options");
  const response = await startRegistration({ optionsJSON: options });
  await api.post("/auth/passkeys/register/verify", { challengeId, name, response });
}

export async function removePasskey(id: string): Promise<void> {
  await api.del(`/auth/passkeys/${encodeURIComponent(id)}`);
}

export async function loginWithPasskey(): Promise<void> {
  const { options, challengeId } = await api.post<{ options: PublicKeyCredentialRequestOptionsJSON; challengeId: string }>("/auth/passkeys/login/options");
  const response = await startAuthentication({ optionsJSON: options });
  await api.post("/auth/passkeys/login/verify", { challengeId, response });
}
