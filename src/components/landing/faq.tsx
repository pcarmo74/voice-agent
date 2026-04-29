"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const faqs = [
  {
    question: "What does Relay actually do?",
    answer:
      "Relay is a self-hosted dashboard that turns your Vapi-powered AI agent and Twilio numbers into a unified inbox. Inbound and outbound voice, SMS, and WhatsApp — every conversation transcribed, stored, and searchable in one place.",
  },
  {
    question: "Do I need Vapi and Twilio accounts?",
    answer:
      "Yes. Relay is the orchestration layer; you bring your own keys. The setup guide walks through provisioning a Vapi assistant and a Twilio phone number, and the .env file lists every variable you need.",
  },
  {
    question: "What does it cost to run?",
    answer:
      "Just the underlying services — Vapi voice minutes, Twilio messaging fees, Firebase usage, and your hosting bill. There's no Relay subscription; you own the instance and pay providers directly.",
  },
  {
    question: "Can I customize the voice and personality?",
    answer:
      "Yes. Edit the system prompt and the agent's first message from the Assistants page, and pick any voice from your configured Vapi voice provider. Changes take effect on the next call — no redeploy.",
  },
  {
    question: "Does it handle inbound and outbound on every channel?",
    answer:
      "Both. Inbound calls and messages land in your dashboard automatically. Outbound calls dial through Vapi from the contact view, and outbound SMS and WhatsApp send from the message composer.",
  },
  {
    question: "Where is my data stored?",
    answer:
      "In your Firebase project. Audio recordings stay with Vapi and Twilio per their retention settings; transcripts, contacts, and call metadata are persisted to your Firestore — nothing routes through a Relay-owned server.",
  },
];

export function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section id="faq" className="py-24">
      <div className="container mx-auto px-4">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Frequently asked questions
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            What Relay is, what it isn&apos;t, and what it costs you to run.
          </p>
        </div>

        <div className="mx-auto mt-12 max-w-2xl divide-y">
          {faqs.map(({ question, answer }, index) => (
            <div key={question}>
              <button
                onClick={() =>
                  setOpenIndex(openIndex === index ? null : index)
                }
                className="flex w-full items-center justify-between py-5 text-left text-sm font-medium transition-colors hover:text-primary"
              >
                {question}
                <ChevronDown
                  className={cn(
                    "ml-4 h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200",
                    openIndex === index && "rotate-180"
                  )}
                />
              </button>
              <div
                className={cn(
                  "grid transition-all duration-200",
                  openIndex === index
                    ? "grid-rows-[1fr] pb-5"
                    : "grid-rows-[0fr]"
                )}
              >
                <div className="overflow-hidden">
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {answer}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
