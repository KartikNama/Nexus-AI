"use client";

export const dynamic = "force-static";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/* Signup flow commented out — all features are open without login/signup
import { Suspense, useState } from "react";
import { createClient } from "@/lib/supabase/client";
...
*/

export default function SignupPage() {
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
