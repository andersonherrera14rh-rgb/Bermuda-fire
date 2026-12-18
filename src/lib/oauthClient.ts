export type OAuthProvider = 'google' | 'facebook';

export interface LinkedAccountInfo {
  provider: OAuthProvider;
  id: string;
  name: string;
  email?: string;
  avatarUrl?: string;
  linkedAt: number;
}

export interface LinkedAccountsMap {
  google?: LinkedAccountInfo;
  facebook?: LinkedAccountInfo;
}

export interface AuthStatusResponse {
  configured: {
    google: boolean;
    facebook: boolean;
  };
  linked: LinkedAccountsMap;
}

export function isTrustedOAuthOrigin(origin: string): boolean {
  return origin === window.location.origin;
}

export async function fetchAuthStatus(): Promise<AuthStatusResponse | null> {
  try {
    const res = await fetch('/api/auth/status', { credentials: 'include' });
    if (!res.ok) return null;
    return (await res.json()) as AuthStatusResponse;
  } catch {
    return null;
  }
}

export async function unlinkProviderAccount(
  provider: OAuthProvider
): Promise<LinkedAccountsMap | null> {
  const res = await fetch('/api/auth/unlink', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ provider }),
  });
  if (!res.ok) {
    throw new Error('No se pudo desvincular la cuenta');
  }
  const data = (await res.json()) as { linked: LinkedAccountsMap };
  return data.linked;
}

export async function launchOAuthPopup(
  provider: OAuthProvider,
  callbacks: {
    onSuccess: (linked: LinkedAccountsMap) => void;
    onError: (msg: string) => void;
    onSettled?: () => void;
  }
): Promise<() => void> {
  let popup: Window | null = null;
  let pollTimer: number | null = null;
  let cleaned = false;

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    window.removeEventListener('message', onMessage);
    if (pollTimer !== null) {
      window.clearInterval(pollTimer);
      pollTimer = null;
    }
    callbacks.onSettled?.();
  };

  const onMessage = async (event: MessageEvent) => {
    if (!isTrustedOAuthOrigin(event.origin)) return;
    if (!popup || event.source !== popup) return;

    if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
      const status = await fetchAuthStatus();
      cleanup();
      callbacks.onSuccess(status?.linked ?? {});
    } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
      cleanup();
      callbacks.onError(
        typeof event.data.error === 'string' ? event.data.error : 'Error al vincular cuenta'
      );
    }
  };

  window.addEventListener('message', onMessage);

  try {
    const response = await fetch(`/api/auth/url?provider=${provider}`, {
      credentials: 'include',
    });
    const body = (await response.json()) as { url?: string; error?: string };
    if (!response.ok || !body.url) {
      cleanup();
      callbacks.onError(
        body.error ||
          `No se pudo iniciar la vinculación con ${provider === 'google' ? 'Google' : 'Facebook'}.`
      );
      return cleanup;
    }

    popup = window.open(body.url, `oauth_${provider}`, 'width=600,height=700');
    if (!popup) {
      cleanup();
      callbacks.onError(
        'Por favor permite las ventanas emergentes (popups) para vincular tu cuenta.'
      );
      return cleanup;
    }

    pollTimer = window.setInterval(async () => {
      if (!popup || !popup.closed) return;
      const status = await fetchAuthStatus();
      cleanup();
      if (status?.linked?.[provider]) {
        callbacks.onSuccess(status.linked);
      }
    }, 500);
  } catch (err) {
    cleanup();
    callbacks.onError(err instanceof Error ? err.message : 'Error de red OAuth');
  }

  return cleanup;
}
