import Link from "next/link";

type HubCard = {
  href: string;
  path: string;
  title: string;
  description: string;
};

const CARDS: HubCard[] = [
  {
    href: "/top-artists",
    path: "/top-artists",
    title: "Top artists",
    description: "Your most-played artists over the medium term.",
  },
  {
    href: "/top-songs",
    path: "/top-songs",
    title: "Top songs",
    description: "Tracks you return to most often.",
  },
  {
    href: "/taste-map",
    path: "/taste-map",
    title: "3D taste map",
    description: "Mock cluster layout — orbit, zoom, explore nodes.",
  },
];

type Props = {
  loggedIn: boolean;
  oauthError?: string;
  signedOut?: boolean;
};

export function HomeVault({ loggedIn, oauthError, signedOut }: Props) {
  return (
    <main className="min-h-screen bg-[var(--vault-bg)]">
      <div className="mx-auto max-w-lg px-6 py-16 sm:py-20">
        <p className="font-mono text-[11px] tracking-wide text-[var(--vault-faint)]">~/vault</p>
        <h1 className="mt-2 text-2xl font-medium tracking-tight text-[var(--vault-text)] sm:text-[1.65rem]">
          Taste vault
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--vault-muted)]">
          A quiet corner for your Spotify listening — lists, tracks, and a spatial mock map.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3 border-b border-[var(--vault-border)] pb-8">
          {loggedIn ? (
            <>
              <span className="inline-flex items-center gap-2 font-mono text-xs text-[var(--vault-muted)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--vault-spotify)]" aria-hidden />
                Spotify connected
              </span>
              <a
                href="/api/auth/logout"
                className="font-mono text-xs text-[var(--vault-faint)] underline-offset-2 transition hover:text-[var(--vault-text)] hover:underline"
              >
                Log out
              </a>
            </>
          ) : (
            <a
              href="/api/auth/login"
              className="inline-flex items-center rounded-md border border-[var(--vault-border)] bg-[var(--vault-surface)] px-4 py-2 font-mono text-xs text-[var(--vault-text)] transition hover:border-[var(--vault-accent)] hover:text-[var(--vault-accent-hover)]"
            >
              Connect Spotify
            </a>
          )}
        </div>

        {signedOut && (
          <p
            className="mt-6 rounded-md border border-[var(--vault-border)] bg-[var(--vault-surface)] px-3 py-2 font-mono text-xs text-[var(--vault-muted)]"
            role="status"
          >
            Session cleared. Connect again to load data.
          </p>
        )}

        {oauthError && (
          <p
            className="mt-6 rounded-md border border-red-900/50 bg-red-950/30 px-3 py-2 font-mono text-xs text-[var(--vault-danger)]"
            role="alert"
          >
            Sign-in error: {oauthError}
          </p>
        )}

        <section className="mt-10">
          <h2 className="font-mono text-[11px] font-normal uppercase tracking-[0.12em] text-[var(--vault-faint)]">
            Open
          </h2>
          <ul className="mt-3 space-y-2">
            {CARDS.map((card) => (
              <li key={card.href}>
                <Link
                  href={card.href}
                  className="group block rounded-lg border border-[var(--vault-border)] bg-[var(--vault-surface)] px-4 py-3.5 transition hover:border-[var(--vault-accent)]/50 hover:bg-[var(--vault-hover)]"
                >
                  <span className="font-mono text-[10px] text-[var(--vault-faint)] group-hover:text-[var(--vault-accent)]">
                    {card.path}
                  </span>
                  <span className="mt-1 block text-base font-medium text-[var(--vault-text)] group-hover:text-[var(--vault-text)]">
                    {card.title}
                  </span>
                  <span className="mt-1 block text-sm leading-snug text-[var(--vault-muted)]">
                    {card.description}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {!loggedIn && (
          <p className="mt-10 font-mono text-[11px] leading-relaxed text-[var(--vault-faint)]">
            Lists and map need a session — connect Spotify first. You can still open pages; they
            will prompt you to sign in.
          </p>
        )}
      </div>
    </main>
  );
}
