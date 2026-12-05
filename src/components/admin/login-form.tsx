import * as React from "react";
import { AlertCircle, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { loginSchema, type LoginInput } from "@/validations/auth";
import { login, AdminApiError } from "@/services/admin";

export function LoginForm() {
  const [values, setValues] = React.useState<LoginInput>({ username: "", password: "" });
  const [error, setError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = loginSchema.safeParse(values);
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? "Enter your credentials.");
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await login(result.data);
      window.location.href = "/admin/";
    } catch (err) {
      setError(err instanceof AdminApiError ? err.message : "Something went wrong.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="bg-background flex min-h-screen items-center justify-center p-[var(--spacing-gutter)]">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Treqlio Analytics</CardTitle>
          <CardDescription>Sign in to view the private dashboard.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="admin-username">Username</Label>
              <Input
                id="admin-username"
                autoComplete="username"
                value={values.username}
                onChange={(event) => setValues({ ...values, username: event.target.value })}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="admin-password">Password</Label>
              <Input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                value={values.password}
                onChange={(event) => setValues({ ...values, password: event.target.value })}
              />
            </div>

            {error && (
              <p role="alert" className="text-destructive flex items-center gap-1.5 text-sm">
                <AlertCircle className="size-3.5 shrink-0" />
                {error}
              </p>
            )}

            <Button type="submit" disabled={isSubmitting} className="mt-1">
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                "Sign in"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
