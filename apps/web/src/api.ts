export async function request<T>(
  path: string,
  body?: unknown,
  method = body ? "POST" : "GET",
): Promise<T> {
  const response = await fetch("/api" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (path === "/session" && response.status === 401) return null as T;
  if (response.status === 401 && !path.startsWith("/auth/")) {
    window.location.replace(
      "/login?next=" + encodeURIComponent(window.location.pathname),
    );
    throw new Error("Session expired.");
  }
  if (response.status === 204) return undefined as T;

  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message ?? "Request failed");
  return data;
}

export type Save = (
  path: string,
  body: unknown,
  method?: string,
) => Promise<void>;
