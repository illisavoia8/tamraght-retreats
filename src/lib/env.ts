function optional(name: string) {
  return process.env[name]?.trim() || undefined;
}

function requiredInProduction(name: string, fallback?: string) {
  const value = optional(name) ?? fallback;
  if (!value && process.env.NODE_ENV === "production") {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value ?? "";
}

export const env = {
  databaseUrl: optional("DATABASE_URL"),
  betterAuthSecret: requiredInProduction("BETTER_AUTH_SECRET", "dev-only-change-me"),
  betterAuthUrl: optional("BETTER_AUTH_URL") ?? "http://localhost:3000",
  siteUrl: optional("NEXT_PUBLIC_SITE_URL") ?? "http://localhost:3000",
  siteName: optional("NEXT_PUBLIC_SITE_NAME") ?? "Tamraght Retreats",
  resendApiKey: optional("RESEND_API_KEY"),
  emailFrom:
    optional("EMAIL_FROM") ?? "Tamraght Retreats <bookings@tamraghtretreats.com>",
  bookingContactEmail: optional("BOOKING_CONTACT_EMAIL"),
  companyBankAccountHolder: optional("COMPANY_BANK_ACCOUNT_HOLDER"),
  companyBankIban: optional("COMPANY_BANK_IBAN"),
  companyBankBic: optional("COMPANY_BANK_BIC"),
  companyBankName: optional("COMPANY_BANK_NAME"),
  companyBankCurrency: optional("COMPANY_BANK_CURRENCY"),
  legalEntityName: optional("LEGAL_ENTITY_NAME"),
  legalEntityAddress: optional("LEGAL_ENTITY_ADDRESS"),
  legalEntityCountry: optional("LEGAL_ENTITY_COUNTRY") ?? "Morocco",
  adminEmail: optional("ADMIN_EMAIL") ?? "admin@tamraghtretreats.com",
  stripeSecretKey: optional("STRIPE_SECRET_KEY"),
  stripeWebhookSecret: optional("STRIPE_WEBHOOK_SECRET"),
  stripePublishableKey: optional("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY"),
  cronSecret: optional("CRON_SECRET"),
};

export function missingPaymentConfig() {
  const missing: string[] = [];
  if (!env.stripeSecretKey) missing.push("STRIPE_SECRET_KEY");
  if (!env.stripeWebhookSecret) missing.push("STRIPE_WEBHOOK_SECRET");
  if (!env.stripePublishableKey) missing.push("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY");
  if (!env.resendApiKey) missing.push("RESEND_API_KEY");
  if (!env.legalEntityName) missing.push("LEGAL_ENTITY_NAME");
  return missing;
}
