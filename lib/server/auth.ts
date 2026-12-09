import "server-only";

import * as oidc from "openid-client";
import {
  createDiagnosticContext,
  logDiagnostic,
  safeErrorFields,
} from "@/lib/server/diagnostics";
import { ServiceError } from "@/lib/server/errors";

let configurationPromise: Promise<oidc.Configuration> | undefined;

function requiredEnv(name: string) {
  const value = process.env[name];
  if (!value) {
    throw new ServiceError(`Required configuration ${name} is missing.`, 503);
  }
  return value;
}

export function oidcConfiguration(
  context = createDiagnosticContext("auth.oidc_configuration"),
) {
  if (!configurationPromise) {
    const startedAt = Date.now();
    logDiagnostic(context, "auth.oidc_discovery.started");
    const issuer = requiredEnv("OIDC_ISSUER");
    const clientId = requiredEnv("OIDC_CLIENT_ID");
    const clientSecret = process.env.OIDC_CLIENT_SECRET;
    configurationPromise = oidc
      .discovery(new URL(issuer), clientId, clientSecret || undefined)
      .then((configuration) => {
        logDiagnostic(context, "auth.oidc_discovery.completed", "info", {
          durationMs: Date.now() - startedAt,
          result: "success",
        });
        return configuration;
      })
      .catch((error: unknown) => {
        configurationPromise = undefined;
        logDiagnostic(context, "auth.oidc_discovery.failed", "error", {
          ...safeErrorFields(error),
          durationMs: Date.now() - startedAt,
          result: "failure",
        });
        throw error;
      });
  }
  return configurationPromise;
}

export function oidcCallbackUrl() {
  return requiredEnv("OIDC_REDIRECT_URI");
}

export function configuredUsernameClaim() {
  return process.env.OIDC_USERNAME_CLAIM?.trim() || "preferred_username";
}
