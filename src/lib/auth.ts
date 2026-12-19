import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import * as schema from "@/db/schema";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
  user: {
    additionalFields: {
      weightUnit: {
        type: "string",
        required: false,
        defaultValue: "kg",
      },
      goalWeightKg: {
        type: "number",
        required: false,
      },
      workoutMode: {
        type: "string",
        required: false,
        defaultValue: "simple",
      },
      dailyActivityPointGoal: {
        type: "number",
        required: false,
      },
      weeklyActivityPointGoal: {
        type: "number",
        required: false,
        defaultValue: 15,
      },
      enabledPersonalModules: {
        type: "string[]",
        required: false,
        defaultValue: ["workouts", "weight"],
      },
    },
  },
  plugins: [nextCookies()],
  secret:
    process.env.BETTER_AUTH_SECRET ??
    "hearth-dev-secret-key-please-change-in-production-32chars",
  baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
});

export type Session = typeof auth.$Infer.Session;
