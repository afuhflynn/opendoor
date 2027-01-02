export type PhotonChannel = "telegram" | "whatsapp";

export type PhotonSendInput = {
  channel: PhotonChannel;
  to: string;
  text: string;
};

export type PhotonSendResult =
  | { ok: true; skipped?: false; id?: string }
  | { ok: false; skipped: true; reason: string }
  | { ok: false; skipped?: false; reason: string };

export function isPhotonConfigured() {
  return Boolean(process.env.PHOTON_API_KEY?.trim());
}

/**
 * Thin Photon adapter (Telegram-first).
 *
 * Gracefully skips when unconfigured. The endpoint is configurable so the
 * integration can be pointed at the real Photon API without code changes.
 */
export async function sendPhotonMessage(
  input: PhotonSendInput,
): Promise<PhotonSendResult> {
  const apiKey = process.env.PHOTON_API_KEY?.trim();
  if (!apiKey)
    return { ok: false, skipped: true, reason: "PHOTON_API_KEY missing" };
  if (!input.to.trim())
    return { ok: false, skipped: true, reason: "missing_recipient" };

  const baseUrl =
    process.env.PHOTON_API_URL?.trim() || "https://api.photon.codes/v1";
  const url = `${baseUrl.replace(/\/$/, "")}/messages/send`;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        channel: input.channel,
        to: input.to,
        text: input.text,
      }),
    });
    const json = (await res.json().catch(() => null)) as {
      id?: string;
      message?: string;
      error?: string;
    } | null;
    if (!res.ok) {
      return {
        ok: false,
        reason: json?.message ?? json?.error ?? `Photon error (${res.status})`,
      };
    }
    return { ok: true, id: json?.id };
  } catch (error) {
    return {
      ok: false,
      reason: error instanceof Error ? error.message : String(error),
    };
  }
}
