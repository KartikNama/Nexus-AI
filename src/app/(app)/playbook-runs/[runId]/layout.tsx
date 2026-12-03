import type { ReactNode } from "react";

export function generateStaticParams() {
  return [{ runId: "demo" }];
}

export default function Layout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
