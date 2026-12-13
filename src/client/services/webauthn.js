export function isWebAuthnSupported() {
  return (
    typeof window !== "undefined" &&
    typeof window.PublicKeyCredential !== "undefined" &&
    Boolean(navigator?.credentials)
  );
}

function base64UrlToBuffer(value) {
  const normalized = String(value).replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function bufferToBase64Url(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export async function createPasskeyCredential(serverOptions) {
  if (!isWebAuthnSupported()) {
    throw new Error("Este navegador não suporta Passkeys (WebAuthn).");
  }
  const publicKey = {
    ...serverOptions,
    challenge: base64UrlToBuffer(serverOptions.challenge),
    user: {
      ...serverOptions.user,
      id: base64UrlToBuffer(serverOptions.user.id),
    },
    ...(Array.isArray(serverOptions.excludeCredentials)
      ? {
          excludeCredentials: serverOptions.excludeCredentials.map((cred) => ({
            ...cred,
            id: base64UrlToBuffer(cred.id),
          })),
        }
      : {}),
  };
  const credential = await navigator.credentials.create({ publicKey });
  if (!credential) throw new Error("Criação da Passkey cancelada.");
  return {
    id: credential.id,
    rawId: bufferToBase64Url(credential.rawId),
    type: credential.type,
    authenticatorAttachment: credential.authenticatorAttachment ?? undefined,
    clientExtensionResults: credential.getClientExtensionResults?.() ?? {},
    response: {
      clientDataJSON: bufferToBase64Url(credential.response.clientDataJSON),
      attestationObject: bufferToBase64Url(credential.response.attestationObject),
      transports: credential.response.getTransports?.() ?? undefined,
    },
  };
}

export async function getPasskeyAssertion(serverOptions) {
  if (!isWebAuthnSupported()) {
    throw new Error("Este navegador não suporta Passkeys (WebAuthn).");
  }
  const publicKey = {
    ...serverOptions,
    challenge: base64UrlToBuffer(serverOptions.challenge),
    ...(Array.isArray(serverOptions.allowCredentials)
      ? {
          allowCredentials: serverOptions.allowCredentials.map((cred) => ({
            ...cred,
            id: base64UrlToBuffer(cred.id),
          })),
        }
      : {}),
  };
  const assertion = await navigator.credentials.get({ publicKey });
  if (!assertion) throw new Error("Autenticação com Passkey cancelada.");
  return {
    id: assertion.id,
    rawId: bufferToBase64Url(assertion.rawId),
    type: assertion.type,
    authenticatorAttachment: assertion.authenticatorAttachment ?? undefined,
    clientExtensionResults: assertion.getClientExtensionResults?.() ?? {},
    response: {
      clientDataJSON: bufferToBase64Url(assertion.response.clientDataJSON),
      authenticatorData: bufferToBase64Url(assertion.response.authenticatorData),
      signature: bufferToBase64Url(assertion.response.signature),
      userHandle: assertion.response.userHandle
        ? bufferToBase64Url(assertion.response.userHandle)
        : undefined,
    },
  };
}
