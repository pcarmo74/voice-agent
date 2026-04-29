import Link from "next/link";
import { Button } from "@/components/ui/button";

export function Hero() {
  return (
    <section className="relative overflow-hidden py-24 md:py-32 lg:py-40">
      <div className="pointer-events-none absolute inset-0 -z-20 bg-grid" />
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,oklch(0.6_0.25_270)_/_12%,transparent_50%)]" />
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_bottom_right,oklch(0.6_0.2_200)_/_8%,transparent_50%)]" />

      <div className="container mx-auto px-4 text-center">
        <div className="mx-auto mb-8 inline-flex items-center gap-2 rounded-full border bg-muted/50 px-4 py-1.5 text-sm text-muted-foreground">
          <span className="inline-block h-2 w-2 rounded-full bg-green-500" />
          Voice &middot; SMS &middot; WhatsApp
        </div>

        <h1 className="mx-auto max-w-4xl text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl lg:text-7xl">
          Every call answered.{" "}
          <span className="bg-gradient-to-r from-purple-600 via-pink-500 to-orange-400 bg-clip-text text-transparent dark:from-purple-400 dark:via-pink-400 dark:to-orange-300">
            Every message handled.
          </span>
        </h1>

        <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground md:text-xl">
          Relay is your self-hosted AI agent for inbound and outbound voice,
          with full transcripts, contacts, and history in one dashboard.
        </p>

        <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <Button render={<Link href="/login" />} size="lg" className="text-base px-8">
            Open Dashboard
          </Button>
          <Button render={<a href="#how-it-works" />} variant="outline" size="lg" className="text-base px-8">
            See how it works
          </Button>
        </div>

        <p className="mt-4 text-sm text-muted-foreground">
          Never miss a call &middot; It never calls in sick
        </p>
      </div>
    </section>
  );
}
