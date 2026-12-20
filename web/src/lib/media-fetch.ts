import webConfig from "@/constants/common-env";
import {
  isRelativeMediaUrl,
  resolveMediaRequestUrl,
  rewriteSameOriginManagedMediaSrc,
} from "@/lib/media-url-normalize";
import { getStoredSessionToken } from "@/store/auth";

function getConfiguredApiBase(): string {
  return (webConfig.apiUrl || "").trim().replace(/\/+$/, "");
}

function getTrustedOrigins(): {
  apiBase: string;
  windowOrigin: string;
  apiOrigin: string;
} {
  const apiBase = getConfiguredApiBase();
  const windowOrigin =
    typeof window !== "undefined" ? window.location.origin : "";
  let apiOrigin = windowOrigin;
  if (apiBase) {
    try {
      apiOrigin = new URL(apiBase, windowOrigin || "http://localhost").origin;
    } catch {
      apiOrigin = windowOrigin;
    }
  }
  return { apiBase, windowOrigin, apiOrigin };
}

export function resolveRequestUrl(rawUrl: string): string {
  return resolveMediaRequestUrl(rawUrl, getConfiguredApiBase());
}

/**
 * Rewrites same-origin, configured-API, or known stale-domain `/images/...` and
 * `/image-thumbnails/...` URLs to append `?proxy=1` on the active origin so the
 * Go server streams remote R2 bytes inline without a cross-origin 302 redirect
 * or dead-domain DNS failure. Leaves `data:`, `blob:`, non-managed paths, and
 * third-party URLs untouched.
 */
export function buildSameOriginImageProxySrc(rawUrl: string): string {
  return rewriteSameOriginManagedMediaSrc(rawUrl, getTrustedOrigins());
}

function isTrustedMediaTarget(targetUrl: string): boolean {
  if (!targetUrl || /^(data|blob):/i.test(targetUrl)) {
    return false;
  }
  if (isRelativeMediaUrl(targetUrl)) {
    return true;
  }
  const { windowOrigin, apiOrigin } = getTrustedOrigins();
  const fallbackBase = windowOrigin || apiOrigin || "http://localhost";
  try {
    const parsed = new URL(targetUrl, fallbackBase);
    return Boolean(
      (windowOrigin && parsed.origin === windowOrigin) ||
        (apiOrigin && parsed.origin === apiOrigin),
    );
  } catch {
    return false;
  }
}

async function fetchAuthorizedImageRequest(
  rawUrl: string,
  method: "GET" | "HEAD",
  signal?: AbortSignal,
): Promise<Response> {
  const targetUrl = buildSameOriginImageProxySrc(rawUrl);
  if (!targetUrl) {
    throw new Error("图片地址为空");
  }
  if (/^(data|blob):/i.test(targetUrl)) {
    return fetch(targetUrl, { signal });
  }

  const trusted = isTrustedMediaTarget(targetUrl);
  if (!trusted) {
    return fetch(targetUrl, {
      method,
      credentials: "omit",
      signal,
    });
  }

  const headers = new Headers();
  const token = await getStoredSessionToken();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  return fetch(targetUrl, {
    method,
    credentials: "include",
    headers,
    signal,
  });
}

export async function fetchAuthorizedImageBlob(
  rawUrl: string,
  signal?: AbortSignal,
): Promise<Response> {
  return fetchAuthorizedImageRequest(rawUrl, "GET", signal);
}

export async function fetchAuthorizedImageHead(
  rawUrl: string,
  signal?: AbortSignal,
): Promise<Response> {
  return fetchAuthorizedImageRequest(rawUrl, "HEAD", signal);
}
