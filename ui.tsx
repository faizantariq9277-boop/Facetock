import { BadgeCheck } from "lucide-react";

export function Avatar({ url, name, size = 40 }: { url?: string | null; name?: string | null; size?: number }) {
  const initial = (name ?? "?").trim().charAt(0).toUpperCase() || "?";
  const style = { width: size, height: size, minWidth: size };
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" style={style} className="rounded-full object-cover bg-[#0b0a1d]" />
  ) : (
    <div
      style={{ ...style, fontSize: size * 0.4 }}
      className="rounded-full flex items-center justify-center font-bold text-white bg-gradient-to-br from-cyan-500 to-purple-600"
    >
      {initial}
    </div>
  );
}

export function PremiumBadge({ show }: { show: boolean }) {
  if (!show) return null;
  return <BadgeCheck size={16} className="inline text-cyan-300 shrink-0" aria-label="Premium" />;
}

export function Spinner() {
  return <div className="mx-auto my-6 h-7 w-7 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />;
}

export function ErrorBox({ text, onRetry, retryLabel }: { text: string; onRetry?: () => void; retryLabel?: string }) {
  return (
    <div className="card3d p-4 text-center text-sm text-red-300">
      <p>{text}</p>
      {onRetry && (
        <button className="btn-ghost mt-3" onClick={onRetry}>
          {retryLabel ?? "Retry"}
        </button>
      )}
    </div>
  );
}
