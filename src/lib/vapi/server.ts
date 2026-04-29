import "server-only";

import { VapiClient } from "@vapi-ai/server-sdk";

let _vapi: VapiClient | null = null;

export function getVapiServer(): VapiClient {
  if (!_vapi) {
    if (!process.env.VAPI_API_KEY) {
      throw new Error(
        "VAPI_API_KEY is not set. Add it to your .env.local file.",
      );
    }
    _vapi = new VapiClient({ token: process.env.VAPI_API_KEY });
  }
  return _vapi;
}
