export type SubscriptionStatus =
  | "active"
  | "canceled"
  | "past_due"
  | "trialing"
  | "inactive";

export interface UserDoc {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  stripeCustomerId: string | null;
  subscriptionStatus: SubscriptionStatus;
  subscriptionPriceId: string | null;
  defaultAssistantId: string | null;
  defaultPhoneNumberId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AssistantDoc {
  id: string;
  uid: string;
  vapiAssistantId: string;
  name: string;
  systemPrompt: string;
  firstMessage: string;
  voiceProvider: string;
  voiceId: string;
  model: string;
  createdAt: Date;
  updatedAt: Date;
}

export type PhoneNumberProvider = "vapi" | "twilio-byo";

export interface PhoneNumberDoc {
  id: string;
  uid: string;
  vapiPhoneNumberId: string;
  e164: string;
  provider: PhoneNumberProvider;
  inboundAssistantId: string | null;
  label: string;
  createdAt: Date;
}

export interface ContactDoc {
  id: string;
  uid: string;
  e164: string;
  name: string;
  notes: string;
  tags: string[];
  lastContactedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type CallDirection = "inbound" | "outbound";

export type CallStatus =
  | "queued"
  | "ringing"
  | "in-progress"
  | "completed"
  | "failed"
  | "no-answer";

export interface CallTranscriptSegment {
  role: "assistant" | "user" | "system";
  text: string;
  at: Date;
}

export interface CallDoc {
  id: string;
  uid: string;
  vapiCallId: string;
  assistantId: string | null;
  contactId: string | null;
  fromE164: string;
  toE164: string;
  direction: CallDirection;
  status: CallStatus;
  startedAt: Date | null;
  endedAt: Date | null;
  durationSec: number | null;
  recordingUrl: string | null;
  transcript: CallTranscriptSegment[];
  endOfCallReport: string | null;
  cost: number | null;
  createdAt: Date;
}

export type MessageChannel = "sms" | "whatsapp";

export type MessageDirection = "inbound" | "outbound";

export type MessageStatus =
  | "queued"
  | "sent"
  | "delivered"
  | "read"
  | "failed"
  | "received";

export interface MessageDoc {
  id: string;
  uid: string;
  contactId: string | null;
  channel: MessageChannel;
  direction: MessageDirection;
  fromE164: string;
  toE164: string;
  body: string;
  mediaUrls: string[];
  status: MessageStatus;
  twilioSid: string;
  errorCode: string | null;
  createdAt: Date;
}
