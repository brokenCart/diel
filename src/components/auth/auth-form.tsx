"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type CSSProperties, type ComponentProps, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import type { EnabledOAuthProviders } from "@/lib/auth";
import { reportInvalid } from "@/lib/form-validation";
import { PAGES_CACHE } from "@/lib/offline/service-worker";
import { cn } from "@/lib/utils";
import { ErrorNote } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Eye, EyeSlash } from "@/components/ui/icons";
import { Collapsible, PageTransition, VesselTransition } from "@/components/ui/motion";
import { domainRings, Rings } from "@/components/ui/rings";

const LOGO_RINGS = domainRings({ water: 0.8, food: 0.72, exercise: 0.64, sleep: 0.56 });

const PROVIDER_LABELS = { google: "Google", github: "GitHub" } as const;
type Provider = keyof typeof PROVIDER_LABELS;

function AuthField({
  id,
  label,
  className,
  ...props
}: ComponentProps<"input"> & { id: string; label: string }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block px-1 text-sub font-semibold">
        {label}
      </label>
      <input
        id={id}
        className={cn(
          "h-13 w-full rounded-2xl bg-surface px-4 text-headline outline-offset-0 placeholder:text-secondary focus-visible:outline-2 focus-visible:outline-water",
          className
        )}
        {...props}
      />
    </div>
  );
}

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
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  if (error && error !== lastError) setLastError(error);
  const [pending, setPending] = useState<"email" | Provider | null>(null);

  useEffect(() => {
    const onPageShow = () => setPending(null);
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  async function clearCachedPages() {
    if (typeof caches !== "undefined") {
      await caches.delete(PAGES_CACHE).catch(() => undefined);
    }
  }

  const isRegister = mode === "register";
  const providers = (["google", "github"] as const).filter((p) => oauthProviders[p]);
  const submitLabel = isRegister ? "Create account" : "Sign in";

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const invalid = reportInvalid(e.currentTarget);
    setError(invalid);
    if (invalid) return;
    setPending("email");
    try {
      const { error: authError } = isRegister
        ? await authClient.signUp.email({
            name: name.trim(),
            email: email.trim(),
            password,
          })
        : await authClient.signIn.email({ email: email.trim(), password });
      if (authError) {
        setError(
          authError.message ||
            (isRegister ? "Could not create account" : "Wrong email or password")
        );
        setPending(null);
        return;
      }
      await clearCachedPages();
      router.push("/");
      router.refresh();
    } catch {
      setError("Could not reach the server. Try again.");
      setPending(null);
    }
  }

  async function handleSocial(provider: Provider) {
    setError(null);
    setPending(provider);
    try {
      await clearCachedPages();
      const { data, error: authError } = await authClient.signIn.social({
        provider,
        callbackURL: "/",
      });
      if (authError || !data?.url) {
        setError(authError?.message || "Could not start sign in");
        setPending(null);
      }
    } catch {
      setError("Could not start sign in");
      setPending(null);
    }
  }

  return (
    <PageTransition>
      <main className="flex min-h-dvh flex-col items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <VesselTransition name="auth-logo">
            <Rings
              rings={LOGO_RINGS}
              size={120}
              stroke={10.5}
              gap={2}
              className="mx-auto w-28"
            />
          </VesselTransition>
          <div className="flow-item" style={{ "--flow-index": 0 } as CSSProperties}>
            <h1 className="mt-7 text-center text-large font-bold">
              {isRegister ? "Create your account" : "Sign in to Diel"}
            </h1>
            <p className="mt-1.5 text-center text-headline text-secondary">
              Water, food, exercise, and sleep.
            </p>
          </div>

          <form
            noValidate
            onSubmit={handleSubmit}
            className="flow-item mt-8 flex flex-col"
            style={{ "--flow-index": 1 } as CSSProperties}
          >
            <div className="space-y-4">
              {isRegister ? (
                <AuthField
                  id="name"
                  label="Name"
                  autoComplete="name"
                  required
                  pattern=".*\S.*"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              ) : null}
              <AuthField
                id="email"
                label="Email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <div className="relative">
                <AuthField
                  id="password"
                  label="Password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={isRegister ? "new-password" : "current-password"}
                  required
                  minLength={isRegister ? 8 : undefined}
                  placeholder={isRegister ? "At least 8 characters" : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-14"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute bottom-1 right-1 flex size-11 items-center justify-center rounded-xl text-secondary transition duration-150 ease-ios hover:text-label active:scale-[var(--motion-scale-press)]"
                >
                  {showPassword ? (
                    <EyeSlash weight="fill" className="size-5" aria-hidden="true" />
                  ) : (
                    <Eye weight="fill" className="size-5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <Collapsible open={Boolean(error)}>
              {lastError ? (
                <div className="pt-4">
                  <ErrorNote>{lastError}</ErrorNote>
                </div>
              ) : null}
            </Collapsible>

            <Button
              type="submit"
              size="lg"
              disabled={pending !== null}
              className="mt-6 w-full"
            >
              {pending === "email"
                ? isRegister
                  ? "Creating account"
                  : "Signing in"
                : submitLabel}
            </Button>
          </form>

          {providers.length > 0 ? (
            <div className="mt-3 grid gap-3">
              {providers.map((provider) => (
                <Button
                  key={provider}
                  variant="quiet"
                  size="lg"
                  disabled={pending !== null}
                  onClick={() => handleSocial(provider)}
                >
                  {pending === provider
                    ? "Redirecting"
                    : `Continue with ${PROVIDER_LABELS[provider]}`}
                </Button>
              ))}
            </div>
          ) : null}

          <p
            className="flow-item mt-7 text-center text-sub text-secondary"
            style={{ "--flow-index": 2 } as CSSProperties}
          >
            {isRegister ? "Already have an account? " : "No account? "}
            <Link
              href={isRegister ? "/login" : "/register"}
              className="rounded font-semibold text-label underline-offset-4 hover:underline"
            >
              {isRegister ? "Sign in" : "Create one"}
            </Link>
          </p>
        </div>
      </main>
    </PageTransition>
  );
}
