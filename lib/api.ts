export async function post<T = Record<string, unknown>>(url: string, body?: object): Promise<{ ok: boolean; error?: string } & T> {
  try {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
    return await r.json();
  } catch { return { ok: false, error: "Koneksi bermasalah. Coba lagi." } as { ok: boolean; error?: string } & T; }
}
