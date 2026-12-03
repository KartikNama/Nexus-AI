"use client";

import { DEMO_CONTACTS, DEMO_WORKSPACE } from "@/lib/demo-data";
import type { Contact, Introduction, Profile, Workspace } from "@/types";

const COOKIE_PREFIX = "nexus_";
const STORAGE_PREFIX = "nexus_static_";

export function setBrowserCookie(name: string, value: string, days = 30): void {
  if (typeof document === "undefined") return;
  const expires = new Date(Date.now() + days * 864e5).toUTCString();
  document.cookie = `${COOKIE_PREFIX}${name}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
}

export function getBrowserCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${COOKIE_PREFIX}${name}=`;
  const parts = document.cookie.split("; ");
  for (const part of parts) {
    if (part.startsWith(prefix)) {
      return decodeURIComponent(part.slice(prefix.length));
    }
  }
  return null;
}

function readStore<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (raw) return JSON.parse(raw) as T;
  } catch {
    // ignore storage errors
  }
  return fallback;
}

function writeStore<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

function getGuestProfile(): Profile {
  const cookieProfile = getBrowserCookie("guest_profile");
  if (cookieProfile) {
    try {
      return JSON.parse(cookieProfile) as Profile;
    } catch {
      // fall through
    }
  }
  const defaultProfile: Profile = {
    id: "guest-user-001",
    email: "guest@nexus-ai.demo",
    name: "Guest Explorer",
    avatar_url: null,
    company: "Nexus AI",
    title: "Founder",
    bio: "Exploring Nexus AI without login",
    linkedin_url: null,
    location: null,
    website_url: null,
    is_admin: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  setBrowserCookie("guest_profile", JSON.stringify(defaultProfile));
  return defaultProfile;
}

function getContacts(): Contact[] {
  return readStore<Contact[]>("contacts", DEMO_CONTACTS);
}

function getWorkspaces(): Workspace[] {
  return readStore<Workspace[]>("workspaces", [DEMO_WORKSPACE]);
}

function getIntros(): Introduction[] {
  return readStore<Introduction[]>("intros", [
    {
      id: "intro-1",
      workspace_id: DEMO_WORKSPACE.id,
      requester_id: "guest-user-001",
      connector_id: null,
      target_contact_id: DEMO_CONTACTS[0]?.id ?? "contact-1",
      status: "requested",
      message: null,
      outreach_draft: null,
      notes: null,
      completed_at: null,
      created_at: new Date(Date.now() - 2 * 86400000).toISOString(),
      updated_at: new Date(Date.now() - 2 * 86400000).toISOString(),
      target_contact: DEMO_CONTACTS[0],
      connector_name: "Emily Rodriguez",
    },
  ]);
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function handleStaticApiRequest(
  pathname: string,
  method: string,
  bodyText: string | null,
  searchParams: URLSearchParams,
): Promise<Response> {
  const body = bodyText ? (() => { try { return JSON.parse(bodyText); } catch { return {}; } })() : {};

  // Profile
  if (pathname === "/api/profile") {
    if (method === "PATCH" || method === "PUT" || method === "POST") {
      const updated = { ...getGuestProfile(), ...body, updated_at: new Date().toISOString() };
      setBrowserCookie("guest_profile", JSON.stringify(updated));
      return jsonResponse(updated);
    }
    return jsonResponse(getGuestProfile());
  }

  // Workspaces
  if (pathname === "/api/workspaces" || pathname === "/api/workspace") {
    const list = getWorkspaces();
    if (method === "POST") {
      const ws = { ...DEMO_WORKSPACE, ...body, id: `ws-${Date.now()}` };
      const next = [...list, ws];
      writeStore("workspaces", next);
      return jsonResponse(ws, 201);
    }
    return jsonResponse(pathname === "/api/workspace" ? list[0] : { workspaces: list, current: list[0] });
  }

  // Contacts
  if (pathname === "/api/contacts") {
    const contacts = getContacts();
    if (method === "POST") {
      const created: Contact = {
        ...body,
        id: `contact-${Date.now()}`,
        workspace_id: DEMO_WORKSPACE.id,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      const next = [created, ...contacts];
      writeStore("contacts", next);
      return jsonResponse(created, 201);
    }
    const q = (searchParams.get("q") || "").toLowerCase();
    const filtered = q
      ? contacts.filter(
          (c) =>
            c.full_name?.toLowerCase().includes(q) ||
            c.company_name?.toLowerCase().includes(q) ||
            c.title?.toLowerCase().includes(q) ||
            c.email?.toLowerCase().includes(q),
        )
      : contacts;
    return jsonResponse({ contacts: filtered, total: filtered.length });
  }

  if (pathname.startsWith("/api/contacts/")) {
    const id = pathname.split("/")[3];
    const contacts = getContacts();
    const found = contacts.find((c) => c.id === id);
    if (method === "PATCH" || method === "PUT") {
      const updated = contacts.map((c) => (c.id === id ? { ...c, ...body, updated_at: new Date().toISOString() } : c));
      writeStore("contacts", updated);
      return jsonResponse(updated.find((c) => c.id === id) ?? {});
    }
    if (method === "DELETE") {
      writeStore("contacts", contacts.filter((c) => c.id !== id));
      return jsonResponse({ deleted: true });
    }
    return jsonResponse(found ?? contacts[0] ?? {});
  }

  // Dashboard
  if (pathname === "/api/dashboard") {
    const contacts = getContacts();
    const intros = getIntros();
    return jsonResponse({
      stats: {
        totalContacts: contacts.length,
        strongConnections: contacts.filter((c) => ((c as unknown as Record<string, number>).strength_score ?? 50) >= 70).length,
        pendingIntros: intros.filter((i) => i.status === "requested").length,
        completedIntros: intros.filter((i) => i.status === "completed").length,
      },
      recentContacts: contacts.slice(0, 5),
      recentIntros: intros.slice(0, 5),
    });
  }

  // Search
  if (pathname === "/api/search") {
    const contacts = getContacts();
    const q = (body?.query || searchParams.get("q") || "").toLowerCase();
    const results = q
      ? contacts.filter(
          (c) =>
            c.full_name?.toLowerCase().includes(q) ||
            c.company_name?.toLowerCase().includes(q) ||
            c.title?.toLowerCase().includes(q),
        )
      : contacts.slice(0, 10);
    return jsonResponse({ results, contacts: results, total: results.length });
  }

  // Intros
  if (pathname === "/api/intros") {
    const intros = getIntros();
    if (method === "POST") {
      const created: Introduction = {
        ...body,
        id: `intro-${Date.now()}`,
        workspace_id: DEMO_WORKSPACE.id,
        requester_id: "guest-user-001",
        status: body.status ?? "requested",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      const next = [created, ...intros];
      writeStore("intros", next);
      return jsonResponse(created, 201);
    }
    return jsonResponse({ intros });
  }

  // Graph
  if (pathname === "/api/graph") {
    const contacts = getContacts();
    const nodes = contacts.slice(0, 30).map((c) => ({
      id: c.id,
      name: c.full_name,
      company: c.company_name,
      title: c.title,
      strength: (c as unknown as Record<string, number>).strength_score ?? 50,
    }));
    return jsonResponse({ nodes, links: [] });
  }

  // Feature flags / notifications / analytics / playbooks / workflows / chats / groups / segments / connectors
  if (pathname === "/api/feature-flags") return jsonResponse({ flags: {} });
  if (pathname === "/api/notifications") return jsonResponse({ notifications: [], unreadCount: 0 });
  if (pathname === "/api/analytics") {
    const contacts = getContacts();
    return jsonResponse({
      totalContacts: contacts.length,
      totalIntros: getIntros().length,
      responseRate: 68,
      monthlyGrowth: [],
    });
  }
  if (pathname === "/api/playbooks") return jsonResponse({ playbooks: readStore("playbooks", []) });
  if (pathname === "/api/workflows") return jsonResponse({ workflows: readStore("workflows", []) });
  if (pathname === "/api/chats") return jsonResponse({ chats: readStore("chats", []) });
  if (pathname === "/api/groups") return jsonResponse({ groups: readStore("groups", []) });
  if (pathname === "/api/segments") return jsonResponse({ segments: readStore("segments", []) });
  if (pathname === "/api/connectors") return jsonResponse({ connectors: [] });

  // Default fallback for any other /api/* route
  return jsonResponse({ ok: true, guest: true });
}

let installed = false;

export function installStaticApiInterceptor(): void {
  if (typeof window === "undefined" || installed) return;
  installed = true;

  // Ensure guest session cookie exists
  getGuestProfile();

  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const urlStr = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    try {
      const parsed = new URL(urlStr, window.location.origin);
      const normalizedPath = parsed.pathname.replace(/^\/Nexus-AI(?=\/api\/)/, "");
      if (parsed.origin === window.location.origin && normalizedPath.startsWith("/api/")) {
        const method = (init?.method || (input instanceof Request ? input.method : "GET")).toUpperCase();
        const bodyText = typeof init?.body === "string" ? init.body : null;
        return await handleStaticApiRequest(normalizedPath, method, bodyText, parsed.searchParams);
      }
    } catch {
      // fall through to original fetch
    }
    return originalFetch(input, init);
  };
}
