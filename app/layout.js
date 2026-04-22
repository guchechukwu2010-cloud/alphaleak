import "./globals.css";

export const metadata = {
  title: "AlphaLeak — Onchain Alpha Scanner",
  description:
    "Real-time token discovery, safety scoring, and risk analysis powered by Birdeye Data API.",
  openGraph: {
    title: "AlphaLeak",
    description: "Scan new Solana token listings for alpha and safety signals in real time.",
    type: "website",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.ico" />
      </head>
      <body>{children}</body>
    </html>
  );
}
