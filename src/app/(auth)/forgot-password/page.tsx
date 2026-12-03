"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/* Forgot password flow commented out — no login/DB required */

export default function ForgotPasswordPage() {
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
