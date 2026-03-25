import Link from "next/link";

type Props = {
  children: React.ReactNode;
  /** Shown under the back link (e.g. page path) */
  pathLabel?: string;
};

/**
 * Shared layout for vault-style inner pages: Obsidian-like frame + back navigation.
 */
export function VaultShell({ children, pathLabel }: Props) {
  return (
    <div className="min-h-screen bg-[var(--vault-bg)]">
      <div className="border-b border-[var(--vault-border)] bg-[var(--vault-surface)]/40">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-5 py-3">
          <Link
            href="/"
            className="font-mono text-xs text-[var(--vault-muted)] transition hover:text-[var(--vault-accent)]"
          >
            ← home
          </Link>
          {pathLabel ? (
            <span className="font-mono text-xs text-[var(--vault-faint)]">{pathLabel}</span>
          ) : null}
        </div>
      </div>
      <div className="mx-auto max-w-4xl px-5 py-10">{children}</div>
    </div>
  );
}
