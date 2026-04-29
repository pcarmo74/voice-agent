"use client";

import { useAuth } from "@/hooks/use-auth";

export function Greeting() {
  const { user } = useAuth();
  const displayName = user?.displayName ?? user?.email ?? "there";

  return (
    <div>
      <h2 className="text-2xl font-bold tracking-tight">
        Welcome back, {displayName}
      </h2>
      <p className="text-muted-foreground">
        Voice and messaging activity will appear here.
      </p>
    </div>
  );
}
