"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/* Reset password / Supabase auth flow commented out — no login/DB required
import { createClient } from "@/lib/supabase/client";
...
*/

export default function ResetPasswordPage() {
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
