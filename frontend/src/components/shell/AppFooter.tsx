'use client';

const X_URL = 'https://x.com/emir_ethh';

/** Sidebar widths must match AppShell: `md:w-[260px] lg:w-[280px]` */

export function AppFooter() {
  return (
    <footer
      className={[
        'box-border min-w-0 shrink-0 border-t border-white/[0.07] bg-[#05050a]/90 px-4 py-2.5 backdrop-blur-md',
        /* Full width only on small screens (no sidebar column) */
        'ml-0 w-full max-w-none',
        /* From md up: footer strip starts after the sidebar — bg + border do not extend under nav */
        'md:ml-[260px] md:w-[calc(100%-260px)]',
        'lg:ml-[280px] lg:w-[calc(100%-280px)]',
      ].join(' ')}
    >
      <div className="mx-auto flex max-w-6xl justify-center md:px-6 lg:px-10">
        <a
          href={X_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="group inline-flex items-center gap-2.5 rounded-xl border border-transparent px-3 py-1.5 font-mono text-[12px] text-slate-500 transition hover:border-white/[0.08] hover:bg-white/[0.04] hover:text-slate-300"
        >
          <svg
            className="h-4 w-4 shrink-0 text-slate-500 transition group-hover:text-slate-200"
            viewBox="0 0 24 24"
            aria-hidden
          >
            <path
              fill="currentColor"
              d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"
            />
          </svg>
          <span>
            Created by <span className="text-slate-300 group-hover:text-violet-200/95">emir_ethh</span>
          </span>
        </a>
      </div>
    </footer>
  );
}
