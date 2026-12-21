import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { getEmailService } from "@/lib/email";

const vercelOrigin = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL.replace(/^https?:\/\//, "")}`
  : undefined;

const authOrigins = Array.from(
  new Set(
    [
      env.betterAuthUrl,
      env.siteUrl,
      vercelOrigin,
      "http://localhost:3000",
      "http://127.0.0.1:3000",
    ].filter(Boolean),
  ),
);

export const auth = betterAuth({
  appName: env.siteName,
  baseURL: env.betterAuthUrl,
  secret: env.betterAuthSecret,
  trustedOrigins: authOrigins,
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  user: {
    additionalFields: {
      status: {
        type: "string",
        defaultValue: "ACTIVE",
        input: false,
      },
      locale: {
        type: "string",
        defaultValue: "en",
      },
      isAdmin: {
        type: "boolean",
        defaultValue: false,
        input: false,
      },
    },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: Boolean(env.resendApiKey),
    minPasswordLength: 10,
    sendResetPassword: async ({ user, url }) => {
      await getEmailService().send({
        to: user.email,
        subject: "Reset your Tamraght Retreats password",
        html: `<p>Reset your password using this link:</p><p><a href="${url}">${url}</a></p>`,
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await getEmailService().send({
        to: user.email,
        subject: "Verify your Tamraght Retreats email",
        html: `<p>Confirm your email to activate your account:</p><p><a href="${url}">${url}</a></p>`,
      });
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 14,
    updateAge: 60 * 60 * 24,
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5,
    },
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 20,
  },
  plugins: [nextCookies()],
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await prisma.guestProfile.create({
            data: {
              userId: user.id,
              firstName: user.name.split(" ")[0] || null,
              lastName: user.name.split(" ").slice(1).join(" ") || null,
            },
          });
        },
      },
    },
  },
});

export type Session = typeof auth.$Infer.Session;
