// Клиентская обвязка авторизации: хранит текущего пользователя и работает с /api/auth/*
import { apiUrl } from "./api";

export type Provider = "google" | "yandex" | "github";

export interface AuthUser {
  id: string;
  email?: string;
  name?: string;
  avatarUrl?: string;
}

type Listener = (user: AuthUser | null) => void;

let currentUser: AuthUser | null = null;
const listeners = new Set<Listener>();

function notify() {
  for (const cb of listeners) {
    try {
      cb(currentUser);
    } catch (e) {
      console.warn("auth listener failed", e);
    }
  }
}

function mapUser(data: unknown): AuthUser | null {
  if (data == null) return null;
  if (typeof data !== "object") return null;
  const obj = data as Record<string, unknown>;
  const rawUser =
    obj.user && typeof obj.user === "object" && obj.user != null
      ? (obj.user as Record<string, unknown>)
      : obj;
  const idVal = (rawUser["id"] ?? rawUser["_id"]) as unknown;
  const emailVal = rawUser["email"] as unknown;
  const nameVal = (rawUser["name"] ?? rawUser["username"]) as unknown;
  const avatarVal = (rawUser["avatarUrl"] ?? rawUser["avatar"]) as unknown;
  const id = idVal != null ? String(idVal) : "";
  const email = typeof emailVal === "string" ? emailVal : undefined;
  const name = typeof nameVal === "string" ? nameVal : undefined;
  const avatarUrl = typeof avatarVal === "string" ? avatarVal : undefined;
  if (!id) return null;
  return { id, email, name, avatarUrl };
}

export async function initAuth(): Promise<AuthUser | null> {
  try {
    const res = await fetch(apiUrl("/api/auth/me"), { credentials: "include" });
    if (!res.ok) {
      currentUser = null;
      notify();
      return null;
    }
    const payload: unknown = await res.json().catch(() => ({}) as unknown);
    currentUser = mapUser(payload);
  } catch {
    currentUser = null;
  }
  notify();
  return currentUser;
}

export function getCurrentUser(): AuthUser | null {
  return currentUser;
}

export function isAuthenticated(): boolean {
  return !!currentUser?.id;
}

export function addAuthChangeListener(cb: Listener): () => void {
  listeners.add(cb);
  // немедленно вызвать с текущим состоянием
  try {
    cb(currentUser);
  } catch {}
  return () => listeners.delete(cb);
}

export async function logout(): Promise<void> {
  try {
    await fetch(apiUrl("/api/auth/logout"), {
      method: "POST",
      credentials: "include",
    });
  } finally {
    currentUser = null;
    notify();
  }
}

export function loginWithProvider(provider: Provider) {
  // Редирект на OAuth-провайдера
  window.location.href = apiUrl(`/api/auth/${provider}`);
}

export async function loginWithEmail(
  email: string,
  password: string,
): Promise<AuthUser | null> {
  const res = await fetch(apiUrl("/api/auth/login"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    const payload = (await res.json().catch(() => ({}))) as {
      error?: string;
    };
    throw new Error(payload?.error || "Login failed");
  }
  const payload: unknown = await res.json().catch(() => ({}) as unknown);
  currentUser = mapUser(payload);
  notify();
  return currentUser;
}

export async function registerWithEmail(
  email: string,
  password: string,
  name?: string,
): Promise<AuthUser | null> {
  const body: { email: string; password: string; name?: string } = {
    email,
    password,
  };
  const trimmed = name?.trim();
  if (trimmed) body.name = trimmed;
  const res = await fetch(apiUrl("/api/auth/register"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const payload = (await res.json().catch(() => ({}))) as {
      error?: string;
    };
    throw new Error(payload?.error || "Registration failed");
  }
  const payload: unknown = await res.json().catch(() => ({}) as unknown);
  currentUser = mapUser(payload);
  notify();
  return currentUser;
}
