import type { ReactNode } from "react";

export function generateStaticParams() {
  return [{ id: "demo", prospectId: "demo" }];
}

export default function Layout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
