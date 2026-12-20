export type ManagedMediaOrigins = {
  apiBase?: string;
  windowOrigin?: string;
  apiOrigin?: string;
};

export function isRelativeMediaUrl(value: string): boolean {
  return !/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(value) && !value.startsWith("//");
}

export function isManagedMediaPathname(pathname: string): boolean {
  return (
    pathname.startsWith("/images/") || pathname.startsWith("/image-thumbnails/")
  );
}

export function isKnownManagedServerOrigin(
  parsed: URL,
  windowOrigin = "",
): boolean {
  const host = parsed.hostname.toLowerCase();
  if (host === "www.shengtu.xyz" || host === "shengtu.xyz") {
    return true;
  }
  if (
    (host === "38.58.58.251" && parsed.port === "3004") ||
    (host === "38.58.59.217" &&
      (parsed.port === "13004" ||
        parsed.port === "3004" ||
        parsed.port === ""))
  ) {
    return true;
  }
  if (windowOrigin) {
    try {
      const currentHost = new URL(windowOrigin).hostname.toLowerCase();
      if (
        currentHost === "localhost" ||
        currentHost === "127.0.0.1" ||
        currentHost === "::1"
      ) {
        return true;
      }
    } catch {
      return false;
    }
  }
  return false;
}

export function resolveMediaRequestUrl(rawUrl: string, apiBase = ""): string {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return "";
  if (/^(data|blob):/i.test(trimmed) || !isRelativeMediaUrl(trimmed)) {
    return trimmed;
  }
  const normalizedPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  const cleanBase = apiBase.trim().replace(/\/+$/, "");
  return cleanBase ? `${cleanBase}${normalizedPath}` : normalizedPath;
}

export function rewriteSameOriginManagedMediaSrc(
  rawUrl: string,
  origins: ManagedMediaOrigins,
): string {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed || /^(data|blob):/i.test(trimmed)) {
    return trimmed;
  }

  const apiBase = (origins.apiBase || "").trim().replace(/\/+$/, "");
  const windowOrigin = origins.windowOrigin || "";
  const apiOrigin = origins.apiOrigin || windowOrigin;
  const fallbackBase = windowOrigin || apiOrigin || "http://localhost";

  try {
    if (isRelativeMediaUrl(trimmed)) {
      const normalizedPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
      const parsed = new URL(normalizedPath, fallbackBase);
      if (!isManagedMediaPathname(parsed.pathname)) {
        return trimmed;
      }
      parsed.searchParams.set("proxy", "1");
      return resolveMediaRequestUrl(
        `${parsed.pathname}${parsed.search}${parsed.hash}`,
        apiBase,
      );
    }

    const parsed = new URL(trimmed, fallbackBase);
    if (!isManagedMediaPathname(parsed.pathname)) {
      return trimmed;
    }

    const matchesTrustedOrigin = Boolean(
      (windowOrigin && parsed.origin === windowOrigin) ||
        (apiOrigin && parsed.origin === apiOrigin),
    );
    const shouldRebindToCurrentOrigin =
      !matchesTrustedOrigin && isKnownManagedServerOrigin(parsed, windowOrigin);

    if (!matchesTrustedOrigin && !shouldRebindToCurrentOrigin) {
      return trimmed;
    }

    parsed.searchParams.set("proxy", "1");
    if (apiBase || shouldRebindToCurrentOrigin) {
      return resolveMediaRequestUrl(
        `${parsed.pathname}${parsed.search}${parsed.hash}`,
        apiBase,
      );
    }
    return parsed.toString();
  } catch {
    return trimmed;
  }
}

export function resolveCopyableManagedMediaUrl(
  rawUrl: string,
  windowOrigin = "",
): string {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return "";
  if (windowOrigin) {
    try {
      const parsed = new URL(trimmed, windowOrigin);
      if (
        isManagedMediaPathname(parsed.pathname) &&
        isKnownManagedServerOrigin(parsed, windowOrigin) &&
        parsed.origin !== windowOrigin
      ) {
        return `${windowOrigin}${parsed.pathname}${parsed.search}${parsed.hash}`;
      }
      if (!/^https?:\/\//i.test(trimmed)) {
        return parsed.toString();
      }
    } catch {
      return trimmed;
    }
  }
  return trimmed;
}
