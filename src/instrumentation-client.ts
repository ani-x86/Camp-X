import * as Sentry from "@sentry/nextjs";
import { scrubSensitiveFields } from "@/lib/logger";

const dsn =
  process.env.NEXT_PUBLIC_SENTRY_DSN ??
  "https://8b6d95f94f6faecca48d4f2ad2ea111f@o4512592554164224.ingest.de.sentry.io/4512592557899856";

Sentry.init({
  dsn,
  tracesSampleRate: process.env.NODE_ENV === "development" ? 1.0 : 0.1,
  integrations: [
    Sentry.replayIntegration(),
    Sentry.feedbackIntegration({ colorScheme: "system" }),
  ],
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1.0,
  beforeSend(event) {
    if (event.extra) {
      event.extra = scrubSensitiveFields(event.extra);
    }
    return event;
  },
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
