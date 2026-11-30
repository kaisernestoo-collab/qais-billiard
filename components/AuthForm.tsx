"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Logo from "./Logo";
import { post } from "@/lib/api";

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const reg = mode === "register";
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setBusy(true);
    const r = await post(reg ? "/api/auth/register" : "/api/auth/login", reg ? { username, email, password } : { email, password });
    setBusy(false);
    if (!r.ok) { setErr(r.error || "Terjadi kesalahan."); return; }
    router.replace("/lobby"); router.refresh();
  }

  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center"><Logo size="lg" /></div>
        <form onSubmit={submit} className="panel space-y-4 p-6" noValidate>
          <h1 className="font-display text-xl text-white">{reg ? "Buat akun" : "Masuk"}</h1>
          {reg && (
            <div>
              <label htmlFor="u" className="mb-1 block text-sm text-ash-300">Nama (username di game)</label>
              <input id="u" className="field" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="nickname" maxLength={16} required />
            </div>
          )}
          <div>
            <label htmlFor="e" className="mb-1 block text-sm text-ash-300">Email</label>
            <input id="e" type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          </div>
          <div>
            <label htmlFor="p" className="mb-1 block text-sm text-ash-300">Password</label>
            <input id="p" type="password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={reg ? "new-password" : "current-password"} minLength={reg ? 8 : undefined} required />
            {reg && <p className="mt-1 text-xs text-ash-400">Minimal 8 karakter.</p>}
          </div>
          {err && <p role="alert" className="rounded-lg border border-red-500/40 bg-red-950/40 px-3 py-2 text-sm text-red-300">{err}</p>}
          <button className="btn-gold w-full" disabled={busy}>{busy ? "Memproses…" : reg ? "Buat akun" : "Masuk"}</button>
          <p className="text-center text-sm text-ash-400">
            {reg ? <>Sudah punya akun? <Link className="text-gold-400 underline" href="/login">Masuk</Link></> : <>Belum punya akun? <Link className="text-gold-400 underline" href="/register">Buat akun</Link></>}
          </p>
        </form>
      </div>
    </main>
  );
}
