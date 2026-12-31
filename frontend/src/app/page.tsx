"use client";

import { useEffect, useState } from "react";
import { KanbanBoard } from "@/components/KanbanBoard";
import { LoginForm } from "@/components/LoginForm";
import { getMe, logout } from "@/lib/api";

export default function Home() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    getMe().then(
      () => setSignedIn(true),
      () => setSignedIn(false)
    );
  }, []);

  const handleSignOut = async () => {
    await logout();
    setSignedIn(false);
  };

  if (signedIn === null) {
    return null;
  }
  return signedIn ? (
    <KanbanBoard
      onSignOut={handleSignOut}
      onSessionExpired={() => setSignedIn(false)}
    />
  ) : (
    <LoginForm onSignIn={() => setSignedIn(true)} />
  );
}
