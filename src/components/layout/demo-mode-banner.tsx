"use client";

import { usePathname } from "next/navigation";
import { isDemoMode } from "@/lib/app-config";
import { isImmersiveMobileRoute, shouldHideAppHeader } from "@/lib/mobile-nav";
import { useMobileApp } from "@/hooks/use-mobile-app";

function isProductionHostname() {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname;
  return host !== "localhost" && host !== "127.0.0.1" && !host.endsWith(".local");
}

export function DemoModeBanner() {
  /* Production/demo warning banner disabled — static guest/cookie mode is active for all users */
  return null;
}
