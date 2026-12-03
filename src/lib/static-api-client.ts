"use client";

import { format, subDays, eachDayOfInterval } from "date-fns";
import { DEMO_COMPANIES, DEMO_CONTACTS, DEMO_PROFILE, DEMO_WORKSPACE } from "@/lib/demo-data";
import {
  addSearchHistory,
  createDemoIntroduction,
  createDemoWorkspace,
  deleteDemoWorkspace,
  filterContactsByQuery,
  getDemoContactById,
  getDemoContacts,
  getDemoDashboardStats,
  getDemoIntroductions,
  getDemoWorkspaces,
  getSearchHistory,
  importDemoContacts,
  setDemoContactsExcluded,
  startDemoSync,
} from "@/lib/demo-store";
import {
  createDemoPlaybook,
  createDemoRun,
  createDemoSegment,
  deleteDemoSegment,
  getDemoAuditLogs,
  getDemoPlaybook,
  getDemoPlaybooks,
  getDemoProspectById,
  getDemoRun,
  getDemoRunProspects,
  getDemoRunsForPlaybook,
  getDemoSegment,
  getDemoSegmentContactIds,
  getDemoSegments,
  getDemoThreadMessages,
  updateDemoPlaybook,
  updateDemoProspect,
  updateDemoSegment,
} from "@/lib/demo-store/playbooks";
import {
  createDemoWorkflow,
  deleteDemoWorkflow,
  getDemoWorkflow,
  getDemoWorkflows,
  updateDemoWorkflow,
} from "@/lib/demo-store/workflows";
import {
  getDemoAdminUsers,
  getDemoAdminWorkspaces,
  getDemoFeatureFlags,
  updateDemoFeatureFlag,
  updateDemoUserAdmin,
  updateDemoWorkspacePlan,
} from "@/lib/demo-store/admin";
import {
  getDemoWorkspaceEmailSettings,
  setupDemoWorkspaceDomain,
  updateDemoWorkspaceEmailSettings,
  verifyDemoWorkspaceDomain,
} from "@/lib/demo-store/workspace-email";
import { CONNECTOR_REGISTRY } from "@/lib/connectors/registry";
import { CONNECTOR_CATEGORY_LABELS, CONNECTOR_CATEGORY_ORDER } from "@/lib/connectors/types";
import type { Contact, GraphData, Profile } from "@/types";

const COOKIE_PREFIX = "nexus_";
const STORAGE_PREFIX = "nexus_static_v1_";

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
    ...DEMO_PROFILE,
    id: "guest-user-001",
    email: "guest@nexus-ai.demo",
    name: "Guest Explorer",
    is_admin: true,
  };
  setBrowserCookie("guest_profile", JSON.stringify(defaultProfile));
  return defaultProfile;
}

function getStoredContacts(): Contact[] {
  return readStore<Contact[]>("contacts", getDemoContacts());
}

function getFeatureFlagsMap(): Record<string, boolean> {
  const flags = getDemoFeatureFlags();
  const map: Record<string, boolean> = {};
  for (const flag of flags) {
    map[flag.key] = flag.enabled;
  }
  return map;
}

function buildDemoGraphData(): GraphData {
  const contacts = getStoredContacts();
  const nodes: GraphData["nodes"] = [
    { id: "user-1", name: getGuestProfile().name || "You", type: "user", val: 20 },
    ...contacts.map((c) => ({
      id: c.id,
      name: c.full_name,
      type: "contact" as const,
      val: Math.max((c.strength_score ?? 50) / 5, 3),
    })),
    ...DEMO_COMPANIES.map((co) => ({
      id: co.id,
      name: co.name,
      type: "company" as const,
      val: 10,
    })),
  ];

  const links: GraphData["links"] = [
    ...contacts.map((c) => ({
      source: "user-1",
      target: c.id,
      type: "connection",
    })),
    ...contacts
      .filter((c) => c.company_id)
      .map((c) => ({
        source: c.id,
        target: c.company_id!,
        type: "works_at",
      })),
    { source: "ct-001", target: "ct-005", type: "mutual" },
    { source: "ct-002", target: "ct-008", type: "mutual" },
    { source: "ct-003", target: "ct-006", type: "introduction" },
  ];

  return { nodes, links };
}

function buildDemoAnalytics() {
  const contacts = getStoredContacts();
  const total = Math.max(contacts.length, 1);
  const dayLabels = eachDayOfInterval({
    start: subDays(new Date(), 13),
    end: new Date(),
  }).map((d, i) => ({
    date: format(d, "MMM d"),
    count: [4, 7, 5, 11, 9, 3, 2, 8, 12, 6, 14, 10, 5, 7][i] ?? 5,
  }));

  return {
    summary: {
      contacts: total,
      contacts_delta: 9,
      searches_7d: 86,
      searches_delta: 21,
      avg_strength: 62,
      stale_contacts: 2,
      pending_intros: getDemoIntroductions().filter((i) => i.status !== "completed").length,
      outreach_sent: 24,
      reply_rate: 28,
      booked: 6,
    },
    searches_per_day: dayLabels,
    top_contacts: contacts.slice(0, 5).map((c) => ({
      id: c.id,
      name: c.full_name,
      interactions: Math.round(c.strength_score ?? 50),
      strength: Math.round(c.strength_score ?? 50),
      company: c.company_name,
    })),
    workspace_growth: [
      { date: "Jan", contacts: 12 },
      { date: "Feb", contacts: 24 },
      { date: "Mar", contacts: 38 },
      { date: "Apr", contacts: 52 },
      { date: "May", contacts: 68 },
      { date: "Jun", contacts: total },
    ],
    engagement: [
      { type: "Emails", count: 156 },
      { type: "LinkedIn", count: 89 },
      { type: "Meetings", count: 42 },
      { type: "Intros", count: 18 },
    ],
    strength_distribution: [
      { key: "cold", label: "Cold", count: contacts.filter((c) => c.strength_score < 25).length, color: "var(--chart-5)" },
      { key: "warm", label: "Warm", count: contacts.filter((c) => c.strength_score >= 25 && c.strength_score < 50).length, color: "var(--chart-4)" },
      { key: "strong", label: "Strong", count: contacts.filter((c) => c.strength_score >= 50 && c.strength_score < 75).length, color: "var(--chart-2)" },
      { key: "champion", label: "Champion", count: contacts.filter((c) => c.strength_score >= 75).length, color: "var(--chart-1)" },
    ],
    outreach_funnel: [
      { stage: "Matched", count: 42 },
      { stage: "Sent", count: 24 },
      { stage: "Replied", count: 9 },
      { stage: "Booked", count: 6 },
    ],
    intro_pipeline: [
      { status: "Draft", count: 2 },
      { status: "Requested", count: 4 },
      { status: "Accepted", count: 3 },
      { status: "Completed", count: 11 },
      { status: "Declined", count: 1 },
    ],
    insights: [
      {
        id: "healthy",
        tone: "positive",
        title: "Pipeline looks healthy",
        description: "All features are unlocked in guest mode and saved to your browser.",
        href: "/search",
        cta: "Find people",
      },
    ],
  };
}

function buildConnectorListResponse() {
  const connectors = CONNECTOR_REGISTRY.map((def) => {
    const connected = def.key === "google_contacts" || def.key === "outlook";
    const accounts = connected
      ? [
          {
            id: `demo-${def.key}-1`,
            email: getGuestProfile().email,
            label: getGuestProfile().email,
            status: "active" as const,
            recordsCount: def.key === "google_contacts" ? 214 : 156,
            lastSync: "2 hours ago",
            autoSyncEnabled: false,
          },
        ]
      : [];
    return {
      key: def.key,
      name: def.name,
      description: def.description,
      category: def.category,
      categoryLabel: def.categoryLabel,
      brandColor: def.brandColor,
      brandInitial: def.brandInitial,
      capabilities: def.capabilities,
      availability: def.availability,
      status: connected ? "active" : "not_connected",
      connected,
      recordsCount: accounts.reduce((sum, a) => sum + a.recordsCount, 0),
      lastSync: connected ? "2 hours ago" : "Never",
      accountCount: accounts.length,
      accounts,
      canConnect: def.availability !== "coming_soon" && def.key !== "custom_data",
      canSync: connected && def.syncSource !== undefined,
      supportsMultipleAccounts: def.key !== "custom_data" && def.availability !== "coming_soon",
      autoSyncEnabled: false,
    };
  });

  const categories = CONNECTOR_CATEGORY_ORDER.map((id) => ({
    id,
    label: CONNECTOR_CATEGORY_LABELS[id],
    count: connectors.filter((c) => c.category === id).length,
  }));

  return {
    connectors,
    stats: {
      total: connectors.length,
      connected: connectors.filter((c) => c.connected).length,
      live: connectors.filter((c) => c.availability === "live").length,
      accounts: connectors.reduce((sum, c) => sum + c.accountCount, 0),
    },
    categories,
  };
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
  const body = bodyText
    ? (() => {
        try {
          return JSON.parse(bodyText) as Record<string, unknown>;
        } catch {
          return {};
        }
      })()
    : {};

  // Feature flags (enable all features for open guest access)
  if (pathname === "/api/feature-flags") {
    return jsonResponse(getFeatureFlagsMap());
  }

  // Notifications
  if (pathname === "/api/notifications") {
    const notifications = readStore<Array<{ id: string; title: string; message: string; read: boolean; created_at: string }>>(
      "notifications",
      [
        {
          id: "notif-1",
          title: "Welcome to Nexus AI",
          message: "All features are open without login. Changes save in your browser.",
          read: false,
          created_at: new Date().toISOString(),
        },
      ],
    );
    if (method === "PATCH") {
      const updated = notifications.map((n) => ({ ...n, read: true }));
      writeStore("notifications", updated);
      return jsonResponse({ success: true });
    }
    return jsonResponse({
      notifications,
      unread: notifications.filter((n) => !n.read).length,
    });
  }

  // Profile
  if (pathname === "/api/profile") {
    if (method === "PATCH" || method === "PUT" || method === "POST") {
      const updated = { ...getGuestProfile(), ...body, updated_at: new Date().toISOString() };
      setBrowserCookie("guest_profile", JSON.stringify(updated));
      return jsonResponse(updated);
    }
    return jsonResponse(getGuestProfile());
  }

  if (pathname.startsWith("/api/profile/")) {
    return jsonResponse(getGuestProfile());
  }

  // Dashboard
  if (pathname === "/api/dashboard") {
    const stats = getDemoDashboardStats();
    const contacts = getStoredContacts();
    return jsonResponse({
      ...stats,
      contacts_indexed: contacts.length,
    });
  }

  // Contacts
  if (pathname === "/api/contacts") {
    const contacts = getStoredContacts();
    if (method === "POST") {
      const fullName = String(body.full_name || "New Contact");
      const created: Contact = {
        id: `contact-${Date.now()}`,
        workspace_id: DEMO_WORKSPACE.id,
        owner_id: getGuestProfile().id,
        full_name: fullName,
        first_name: fullName.split(" ")[0] ?? null,
        last_name: fullName.split(" ").slice(1).join(" ") || null,
        title: (body.title as string | null) ?? null,
        email: (body.email as string | null) ?? null,
        phone: (body.phone as string | null) ?? null,
        linkedin_url: (body.linkedin_url as string | null) ?? null,
        company_id: null,
        company_name: (body.company_name as string | null) ?? null,
        location: (body.location as string | null) ?? null,
        bio: (body.bio as string | null) ?? null,
        tags: Array.isArray(body.tags) ? (body.tags as string[]) : [],
        source: null,
        strength_score: 50,
        last_interaction_at: null,
        metadata: {},
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      const next = [created, ...contacts];
      writeStore("contacts", next);
      return jsonResponse(created, 201);
    }

    const q = (searchParams.get("q") || "").toLowerCase();
    const limit = Number(searchParams.get("limit") || 0);
    let filtered = q ? filterContactsByQuery(q, contacts) : contacts;
    if (limit > 0) filtered = filtered.slice(0, limit);
    return jsonResponse({ contacts: filtered, total: contacts.length });
  }

  if (pathname === "/api/contacts/import" && method === "POST") {
    const rows = Array.isArray(body.contacts)
      ? (body.contacts as Array<{ full_name: string; email?: string; title?: string; company_name?: string }>)
      : [];
    const result = importDemoContacts(rows);
    writeStore("contacts", getDemoContacts());
    return jsonResponse(result);
  }

  if (pathname === "/api/contacts/exclude" && method === "POST") {
    const ids = Array.isArray(body.ids) ? (body.ids as string[]) : [];
    const excluded = Boolean(body.excluded);
    const result = setDemoContactsExcluded(ids, excluded);
    writeStore("contacts", getDemoContacts());
    return jsonResponse(result);
  }

  if (pathname.startsWith("/api/contacts/")) {
    const id = pathname.split("/")[3];
    const contacts = getStoredContacts();
    const found = contacts.find((c) => c.id === id) ?? getDemoContactById(id) ?? contacts[0];
    if (method === "PATCH" || method === "PUT") {
      const updated = contacts.map((c) =>
        c.id === id ? { ...c, ...body, updated_at: new Date().toISOString() } : c,
      );
      writeStore("contacts", updated);
      return jsonResponse(updated.find((c) => c.id === id) ?? found);
    }
    if (method === "DELETE") {
      writeStore(
        "contacts",
        contacts.filter((c) => c.id !== id),
      );
      return jsonResponse({ deleted: true });
    }
    return jsonResponse(found ?? {});
  }

  // Workspaces / Groups
  if (pathname === "/api/workspaces") {
    if (method === "POST") {
      const ws = createDemoWorkspace(String(body.name || "New Group"));
      return jsonResponse(ws, 201);
    }
    return jsonResponse({ workspaces: getDemoWorkspaces() });
  }

  if (pathname.startsWith("/api/workspaces/")) {
    const id = pathname.split("/")[3];
    const list = getDemoWorkspaces();
    const ws = list.find((w) => w.id === id) ?? list[0] ?? DEMO_WORKSPACE;
    if (method === "DELETE") {
      deleteDemoWorkspace(id);
      return jsonResponse({ deleted: true });
    }
    return jsonResponse({
      ...ws,
      role: "owner",
      members: [
        {
          id: "member-1",
          user_id: getGuestProfile().id,
          role: "owner",
          joined_at: ws.created_at,
          profile: getGuestProfile(),
        },
      ],
      invites: [],
    });
  }

  if (pathname === "/api/workspace/email") {
    if (method === "PATCH" || method === "PUT") {
      return jsonResponse(updateDemoWorkspaceEmailSettings(body as Parameters<typeof updateDemoWorkspaceEmailSettings>[0]));
    }
    if (method === "POST") {
      if (body.action === "verify") return jsonResponse(verifyDemoWorkspaceDomain());
      return jsonResponse(setupDemoWorkspaceDomain());
    }
    return jsonResponse(getDemoWorkspaceEmailSettings());
  }

  if (pathname === "/api/workspace") {
    return jsonResponse(getDemoWorkspaces()[0] ?? DEMO_WORKSPACE);
  }

  // Search
  if (pathname === "/api/search/history") {
    return jsonResponse({ history: getSearchHistory() });
  }

  if (pathname === "/api/search") {
    const query = String(body.query || searchParams.get("q") || "");
    if (query) addSearchHistory(query);
    const contacts = getStoredContacts();
    const matched = query ? filterContactsByQuery(query, contacts) : contacts.slice(0, 6);
    const results = matched.map((c) => ({
      ...c,
      match_score: 0.92,
      match_reason: query ? `Matches "${query}" in your workspace network` : "Strong connection",
      source: "workspace" as const,
      in_contacts: true,
    }));
    return jsonResponse({
      contacts: results,
      summary: `Found ${results.length} matching contacts in your workspace network.`,
      suggested_actions: [
        "Request a warm introduction",
        "Save selected contacts to a segment",
      ],
      source: "workspace",
      sources: {
        workspace: { count: results.length, success: true },
        apollo: { count: 0, success: true },
      },
    });
  }

  // Intros
  if (pathname === "/api/intros") {
    if (method === "POST") {
      const targetId = String(body.target_contact_id || getStoredContacts()[0]?.id || "");
      const intro = createDemoIntroduction(targetId);
      return jsonResponse(intro ?? { error: "Contact not found" }, intro ? 201 : 404);
    }
    return jsonResponse({ introductions: getDemoIntroductions() });
  }

  // Graph & Analytics
  if (pathname === "/api/graph") {
    return jsonResponse(buildDemoGraphData());
  }

  if (pathname === "/api/analytics") {
    return jsonResponse(buildDemoAnalytics());
  }

  // Playbooks, Segments, Runs
  if (pathname === "/api/playbooks") {
    if (method === "POST") {
      const pb = createDemoPlaybook(
        String(body.name || "Untitled Playbook"),
        body.description as string | undefined,
        body.goal as string | undefined,
      );
      return jsonResponse(pb, 201);
    }
    return jsonResponse({ playbooks: getDemoPlaybooks() });
  }

  if (pathname.startsWith("/api/playbooks/")) {
    const parts = pathname.split("/");
    const id = parts[3];
    const sub = parts[4];
    if (sub === "runs") {
      if (method === "POST") {
        const run = createDemoRun(id, body.segment_id as string | undefined, Boolean(body.dry_run));
        return jsonResponse(run, 201);
      }
      return jsonResponse({ runs: getDemoRunsForPlaybook(id) });
    }
    if (sub === "audit") {
      return jsonResponse({ logs: getDemoAuditLogs() });
    }
    const pb = getDemoPlaybook(id) ?? getDemoPlaybooks()[0];
    if (method === "PATCH") {
      return jsonResponse(updateDemoPlaybook(pb.id, body) ?? pb);
    }
    return jsonResponse({ playbook: pb });
  }

  if (pathname.startsWith("/api/playbook-runs/")) {
    const parts = pathname.split("/");
    const runId = parts[3];
    const run = getDemoRun(runId);
    if (parts[4] === "prospects" && parts[5]) {
      const prospectId = parts[5];
      if (method === "PATCH") {
        return jsonResponse(updateDemoProspect(prospectId, body));
      }
      return jsonResponse({ prospect: getDemoProspectById(prospectId) });
    }
    return jsonResponse({ run, prospects: run ? getDemoRunProspects(run.id) : [] });
  }

  if (pathname === "/api/segments") {
    if (method === "POST") {
      const seg = createDemoSegment(
        String(body.name || "New Segment"),
        body.description as string | undefined,
        Array.isArray(body.contact_ids) ? (body.contact_ids as string[]) : [],
      );
      return jsonResponse(seg, 201);
    }
    return jsonResponse({ segments: getDemoSegments() });
  }

  if (pathname.startsWith("/api/segments/")) {
    const id = pathname.split("/")[3];
    if (method === "DELETE") {
      deleteDemoSegment(id);
      return jsonResponse({ deleted: true });
    }
    if (method === "PATCH") {
      return jsonResponse(updateDemoSegment(id, body));
    }
    const seg = getDemoSegment(id) ?? getDemoSegments()[0];
    const contactIds = seg ? getDemoSegmentContactIds(seg.id) : [];
    const contacts = getStoredContacts().filter((c) => contactIds.includes(c.id));
    return jsonResponse({ segment: seg, contacts });
  }

  // Workflows
  if (pathname === "/api/workflows") {
    if (method === "POST") {
      const wf = createDemoWorkflow({
        name: body.name as string | undefined,
        description: body.description as string | undefined,
      });
      return jsonResponse(wf, 201);
    }
    return jsonResponse({ workflows: getDemoWorkflows() });
  }

  if (pathname.startsWith("/api/workflows/")) {
    const id = pathname.split("/")[3];
    if (method === "DELETE") {
      deleteDemoWorkflow(id);
      return jsonResponse({ deleted: true });
    }
    if (method === "PATCH") {
      return jsonResponse({ workflow: updateDemoWorkflow(id, body) });
    }
    return jsonResponse({ workflow: getDemoWorkflow(id) ?? getDemoWorkflow(getDemoWorkflows()[0]?.id ?? "") });
  }

  // Chats
  if (pathname === "/api/chats") {
    return jsonResponse({ chats: [] });
  }
  if (pathname.startsWith("/api/chats/")) {
    const id = pathname.split("/")[3];
    return jsonResponse({ messages: getDemoThreadMessages(id), chat_enabled: true });
  }

  // Connectors & Sync
  if (pathname === "/api/connectors") {
    return jsonResponse(buildConnectorListResponse());
  }
  if (pathname.startsWith("/api/connectors/")) {
    const key = pathname.split("/")[3];
    const list = buildConnectorListResponse();
    const connector = list.connectors.find((c) => c.key === key) ?? list.connectors[0];
    return jsonResponse({ connector });
  }
  if (pathname === "/api/sync") {
    return jsonResponse(startDemoSync(String(body.source || "google")));
  }

  // Admin
  if (pathname === "/api/admin") {
    return jsonResponse({
      users: getDemoAdminUsers(),
      workspaces: getDemoAdminWorkspaces(),
      featureFlags: getDemoFeatureFlags(),
    });
  }
  if (pathname === "/api/admin/feature-flags" && method === "PATCH") {
    updateDemoFeatureFlag(String(body.key || ""), Boolean(body.enabled));
    return jsonResponse({ success: true });
  }
  if (pathname === "/api/admin/users" && method === "PATCH") {
    updateDemoUserAdmin(String(body.user_id || ""), Boolean(body.is_admin));
    return jsonResponse({ success: true });
  }
  if (pathname === "/api/admin/workspaces" && method === "PATCH") {
    updateDemoWorkspacePlan(String(body.workspace_id || ""), String(body.plan || "pro"));
    return jsonResponse({ success: true });
  }

  // Billing / Support / Audit / Apollo
  if (pathname === "/api/billing") {
    return jsonResponse({ plan: "pro", status: "active", usage: { contacts: getStoredContacts().length, searches: 12 } });
  }
  if (pathname === "/api/support") {
    return jsonResponse({ tickets: [], unread: 0 });
  }
  if (pathname === "/api/audit") {
    return jsonResponse({ logs: getDemoAuditLogs() });
  }
  if (pathname.startsWith("/api/apollo")) {
    return jsonResponse({ people: [], records: [], saved: [] });
  }

  // Default fallback
  return jsonResponse({ ok: true, guest: true });
}

let installed = false;

export function installStaticApiInterceptor(): void {
  if (typeof window === "undefined" || installed) return;
  installed = true;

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
