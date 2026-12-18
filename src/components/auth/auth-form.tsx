"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Activity, Droplets, Moon, Utensils } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import type { EnabledOAuthProviders } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { ThemeToggle } from "@/components/ui/theme-toggle";

export function AuthForm({
  mode,
  oauthProviders,
}: {
  mode: "login" | "register";
  oauthProviders: EnabledOAuthProviders;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isRegister = mode === "register";
  const hasOAuth = oauthProviders.google || oauthProviders.github;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (isRegister) {
        const res = await authClient.signUp.email({
          name: name.trim(),
          email: email.trim(),
          password,
        });
        if (res.error) {
          setError(res.error.message || "Could not create account.");
          setLoading(false);
          return;
        }
      } else {
        const res = await authClient.signIn.email({
          email: email.trim(),
          password,
        });
        if (res.error) {
          setError(res.error.message || "Invalid email or password.");
          setLoading(false);
          return;
        }
      }

      router.push("/");
      router.refresh();
    } catch {
      setError("Network or server error. Ensure PostgreSQL is running.");
      setLoading(false);
    }
  }

  async function handleSocial(provider: "google" | "github") {
    setError(null);
    await authClient.signIn.social({
      provider,
      callbackURL: "/",
    });
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-10 dark:bg-zinc-950">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex items-center gap-1.5 rounded-2xl border border-zinc-200 bg-white px-3.5 py-2 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
            <Droplets className="h-4 w-4 text-sky-500" />
            <Utensils className="h-4 w-4 text-emerald-500" />
            <Activity className="h-4 w-4 text-orange-500" />
            <Moon className="h-4 w-4 text-indigo-500" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Diel</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {isRegister ? "Create an account" : "Sign in to Diel"}
          </p>
        </div>

        <Card className="p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister ? (
              <div>
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Morgan"
                />
              </div>
            ) : null}

            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>

            <div>
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
              />
            </div>

            {error ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                {error}
              </div>
            ) : null}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading
                ? isRegister
                  ? "Creating account..."
                  : "Signing in..."
                : isRegister
                  ? "Create account"
                  : "Sign in"}
            </Button>
          </form>

          {hasOAuth ? (
            <div className="mt-5 space-y-3">
              <div className="relative flex items-center justify-center">
                <span className="h-px w-full bg-zinc-200 dark:bg-zinc-800" />
                <span className="bg-white px-2.5 text-xs text-zinc-400 dark:bg-zinc-900">
                  or continue with
                </span>
                <span className="h-px w-full bg-zinc-200 dark:bg-zinc-800" />
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {oauthProviders.google ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => handleSocial("google")}
                  >
                    Google
                  </Button>
                ) : null}
                {oauthProviders.github ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => handleSocial("github")}
                  >
                    GitHub
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}
        </Card>

        <p className="text-center text-sm text-zinc-500 dark:text-zinc-400">
          {isRegister ? (
            <>
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-medium text-zinc-900 underline-offset-4 hover:underline dark:text-zinc-100"
              >
                Sign in
              </Link>
            </>
          ) : (
            <>
              New to Diel?{" "}
              <Link
                href="/register"
                className="font-medium text-zinc-900 underline-offset-4 hover:underline dark:text-zinc-100"
              >
                Create an account
              </Link>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
