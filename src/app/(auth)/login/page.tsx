"use client";

export const dynamic = "force-static";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/* Login flow commented out — all features are open without login/signup
import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
...
*/

export default function LoginPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/dashboard");
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
      Redirecting to dashboard…
    </div>
  );
}
