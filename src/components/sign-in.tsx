"use client";

import { useState } from "react";
import { signInWithEmail, signInWithGoogle } from "@/app/actions";
import { Form, Submit } from "./client";

export function SignIn({ next, email }: { next: string; email: boolean }) {
  const [creating, setCreating] = useState(false);
  return (
    <div className="space-y-6">
      <Form action={signInWithGoogle}>
        <input type="hidden" name="next" value={next} />
        <Submit className="btn w-full">Continue with Google</Submit>
      </Form>
      {email && (
        <>
          <Form action={signInWithEmail} className="rule space-y-4 pt-6">
            <input type="hidden" name="next" value={next} />
            <input type="hidden" name="intent" value={creating ? "create" : "signin"} />
            {creating && (
              <label className="block">
                <span className="label">Name</span>
                <input name="name" autoComplete="given-name" required maxLength={40} className="field" />
              </label>
            )}
            <label className="block">
              <span className="label">Email</span>
              <input name="email" type="email" autoComplete="email" required className="field" />
            </label>
            <label className="block">
              <span className="label">Password</span>
              <input
                name="password"
                type="password"
                required
                minLength={creating ? 10 : undefined}
                autoComplete={creating ? "new-password" : "current-password"}
                className="field"
              />
            </label>
            <Submit className="btn btn-quiet w-full">{creating ? "Create account" : "Sign in with email"}</Submit>
          </Form>
          <button type="button" className="textlink min-h-11" onClick={() => setCreating(!creating)}>
            {creating ? "I already have an account" : "Create an account with email"}
          </button>
        </>
      )}
    </div>
  );
}
