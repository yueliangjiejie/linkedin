"use client";

import { useState } from "react";
import type { FormEvent } from "react";

export type ContactLabels = {
  name: string;
  email: string;
  message: string;
  emailInvalid: string;
  submit: string;
  pending: string;
  missing: string;
  working: string;
  sent: string;
  error: string;
  network: string;
};

type ContactState = "idle" | "working" | "sent" | "error";

export default function ContactForm({ labels }: { labels: ContactLabels }) {
  const [state, setState] = useState<ContactState>("idle");
  const [status, setStatus] = useState("");
  const [ready, setReady] = useState(false);

  function problems(form: HTMLFormElement): string[] {
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();
    const missing: string[] = [];
    if (!name) missing.push(labels.name);
    if (!email) missing.push(labels.email);
    else if (!/^\S+@\S+\.\S+$/.test(email)) missing.push(labels.emailInvalid);
    if (!message) missing.push(labels.message);
    setReady(missing.length === 0);
    return missing;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const missing = problems(form);
    if (missing.length > 0) {
      setState("error");
      setStatus(`${labels.missing}${missing.join("、")}`);
      return;
    }
    const data = new FormData(form);
    setState("working");
    setStatus(labels.working);
    try {
      const res = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: String(data.get("name") ?? ""),
          email: String(data.get("email") ?? ""),
          message: String(data.get("message") ?? ""),
        }),
      });
      const json = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (res.ok && json?.ok) {
        setState("sent");
        setStatus(labels.sent);
        form.reset();
        setReady(false);
      } else {
        setState("error");
        setStatus(json?.error ?? labels.error);
      }
    } catch {
      setState("error");
      setStatus(labels.network);
    }
  }

  return (
    <form
      className="contact-form"
      data-shipsite-contact=""
      noValidate
      onSubmit={onSubmit}
      onChange={(event) => problems(event.currentTarget)}
    >
      <div className="field">
        <label htmlFor="contact-name">{labels.name}</label>
        <input id="contact-name" name="name" type="text" autoComplete="name" required />
      </div>
      <div className="field">
        <label htmlFor="contact-email">{labels.email}</label>
        <input id="contact-email" name="email" type="email" autoComplete="email" required />
      </div>
      <div className="field">
        <label htmlFor="contact-message">{labels.message}</label>
        <textarea id="contact-message" name="message" rows={6} required />
      </div>
      <button
        type="submit"
        className="ss-primary"
        aria-disabled={!ready}
        aria-busy={state === "working"}
      >
        {state === "working" ? labels.pending : labels.submit}
      </button>
      <p
        className="status-line"
        data-shipsite-status=""
        role="status"
        aria-live="polite"
        data-state={state}
      >
        {status}
      </p>
    </form>
  );
}
