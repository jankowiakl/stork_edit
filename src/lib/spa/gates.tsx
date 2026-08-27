import type { ReactNode } from "react";

export const SIGN_IN_PATH = "/login";

export function SignedIn({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export function SignedOut({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export function RedirectToSignIn() {
  return null;
}

export function UserButton() {
  return null;
}
