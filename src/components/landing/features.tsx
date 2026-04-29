import {
  Phone,
  MessageSquare,
  MessageCircle,
  Bot,
  FileText,
  Shield,
} from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";

const features = [
  {
    icon: Phone,
    title: "Inbound & outbound voice",
    description:
      "Your assistant answers, screens, and dials out from the dashboard. Every call recorded with a real-time transcript and end-of-call summary.",
  },
  {
    icon: MessageSquare,
    title: "Two-way SMS",
    description:
      "Send and receive texts in threaded conversations. Full history, delivery status, and search across every contact you've ever talked to.",
  },
  {
    icon: MessageCircle,
    title: "WhatsApp messaging",
    description:
      "Same inbox, second channel. Send via Twilio's WhatsApp Business API with delivery and read receipts surfaced inline.",
  },
  {
    icon: Bot,
    title: "Tunable assistant",
    description:
      "Edit the system prompt, pick a voice, and set the first thing your agent says. Changes apply to the next call — no redeploy.",
  },
  {
    icon: FileText,
    title: "Searchable transcripts",
    description:
      "Speaker-labeled transcripts for every conversation, indexed and searchable. Skim a call in seconds or grep months of history.",
  },
  {
    icon: Shield,
    title: "Self-hosted, end-to-end",
    description:
      "Your Firebase, your Vapi key, your Twilio numbers. No middleman, no shared data, no per-seat fees — your conversations stay yours.",
  },
];

export function Features() {
  return (
    <section id="features" className="bg-muted/30 py-24">
      <div className="container mx-auto px-4">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            One inbox. Every channel.
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Voice, SMS, and WhatsApp in a single dashboard you control end-to-end.
          </p>
        </div>

        <div className="mx-auto mt-12 grid max-w-5xl gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, description }) => (
            <Card
              key={title}
              className="border-transparent bg-background/60 backdrop-blur-sm transition-colors hover:border-primary/20"
            >
              <CardHeader>
                <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                  <Icon className="h-5 w-5 text-primary" />
                </div>
                <CardTitle className="text-lg">{title}</CardTitle>
                <CardDescription>{description}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
