import { Plug, Sliders, Activity, BarChart3 } from "lucide-react";

const steps = [
  {
    icon: Plug,
    step: "1",
    title: "Connect your stack",
    description:
      "Drop in your Vapi key and Twilio credentials. Point your phone numbers at Relay's webhooks and you're wired up.",
  },
  {
    icon: Sliders,
    step: "2",
    title: "Shape your agent",
    description:
      "Write the system prompt, pick a voice, and decide what your assistant says the moment it picks up the phone.",
  },
  {
    icon: Activity,
    step: "3",
    title: "Go live on every channel",
    description:
      "Inbound calls, SMS, and WhatsApp route through Relay automatically. Outbound dials and messages send from the dashboard.",
  },
  {
    icon: BarChart3,
    step: "4",
    title: "Review and follow up",
    description:
      "Replay recordings, scan transcripts, and read end-of-call summaries — every conversation threaded by contact.",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="py-24">
      <div className="container mx-auto px-4">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            How it works
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            From cold install to handling live calls in an afternoon...
          </p>
        </div>

        <div className="mx-auto mt-16 grid max-w-5xl gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(({ icon: Icon, step, title, description }) => (
            <div key={step} className="relative text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
                <Icon className="h-6 w-6" />
              </div>
              <span className="mb-2 block text-sm font-bold text-primary">
                Step {step}
              </span>
              <h3 className="mb-2 text-lg font-semibold">{title}</h3>
              <p className="text-sm text-muted-foreground">{description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
