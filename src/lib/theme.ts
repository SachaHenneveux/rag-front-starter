/**
 * Per-client branding. Rebranding a deployment should only touch this file
 * and the assets under `public/`.
 *
 * Colors are injected as CSS variables in `app/layout.tsx`, overriding the
 * defaults declared in `app/globals.css`.
 */
export const theme = {
  /** Application name shown in the sidebar and the browser tab. */
  appName: "RAG Studio",
  /** Short description used in the page metadata. */
  description: "Interface pour indexer des documents et les interroger",
  /** Logo displayed in the sidebar; place the file under public/. */
  logoPath: "/logo.svg",
  /** BCP 47 language tag for the UI. */
  locale: "fr",
  /** Welcome screen shown when the conversation is empty. */
  welcomeTitle: "Posez une question sur vos documents indexés.",
  welcomeSubtitle: "Les questions de suivi tiennent compte de la conversation.",
  colors: {
    /** Brand accent: buttons, links, active states. */
    accent: "#7c6cf4",
    /** Soft accent: user message bubbles, active nav background. */
    accentSoft: "#2a2547",
  },
} as const;
