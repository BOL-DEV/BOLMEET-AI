import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().url("DATABASE_URL must be a valid PostgreSQL connection string"),
  AUTH_SECRET: z.string().min(1, "AUTH_SECRET is required for session security"),
  NEXTAUTH_URL: z.string().url("NEXTAUTH_URL must be a valid absolute URL"),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GITHUB_CLIENT_ID: z.string().optional(),
  GITHUB_CLIENT_SECRET: z.string().optional(),
  EMAIL_SERVER_HOST: z.string().optional(),
  EMAIL_SERVER_PORT: z.string().transform((v) => Number(v)).pipe(z.number()).optional(),
  EMAIL_SERVER_USER: z.string().optional(),
  EMAIL_SERVER_PASSWORD: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  LIVEKIT_URL: z.string().url("LIVEKIT_URL must be a valid LiveKit connection URL").optional(),
  LIVEKIT_API_KEY: z.string().optional(),
  LIVEKIT_API_SECRET: z.string().optional(),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  DEEPGRAM_API_KEY: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  DEFAULT_STORAGE_PROVIDER: z.string().optional().default("backblaze"),
  BACKBLAZE_KEY_ID: z.string().optional(),
  BACKBLAZE_APPLICATION_KEY: z.string().optional(),
  BACKBLAZE_BUCKET_NAME: z.string().optional(),
  BACKBLAZE_ENDPOINT: z.string().optional(),
  BACKBLAZE_REGION: z.string().optional(),
}).superRefine((data, ctx) => {
  if (data.DEFAULT_STORAGE_PROVIDER === "backblaze") {
    if (!data.BACKBLAZE_KEY_ID) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["BACKBLAZE_KEY_ID"],
        message: "BACKBLAZE_KEY_ID is required when DEFAULT_STORAGE_PROVIDER is 'backblaze'",
      });
    }
    if (!data.BACKBLAZE_APPLICATION_KEY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["BACKBLAZE_APPLICATION_KEY"],
        message: "BACKBLAZE_APPLICATION_KEY is required when DEFAULT_STORAGE_PROVIDER is 'backblaze'",
      });
    }
    if (!data.BACKBLAZE_BUCKET_NAME) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["BACKBLAZE_BUCKET_NAME"],
        message: "BACKBLAZE_BUCKET_NAME is required when DEFAULT_STORAGE_PROVIDER is 'backblaze'",
      });
    }
    if (!data.BACKBLAZE_ENDPOINT) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["BACKBLAZE_ENDPOINT"],
        message: "BACKBLAZE_ENDPOINT must be a valid URL",
      });
    }
    if (!data.BACKBLAZE_REGION) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["BACKBLAZE_REGION"],
        message: "BACKBLAZE_REGION is required when DEFAULT_STORAGE_PROVIDER is 'backblaze'",
      });
    }
  }
});

export const validateEnv = () => {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    console.error("❌ Invalid environment variables:");
    result.error.issues.forEach((issue) => {
      console.error(`  - ${issue.path.join(".")}: ${issue.message}`);
    });
    // Return errors without crashing client/server prematurely in build environments
    return {
      success: false,
      errors: result.error.issues,
    };
  }

  return {
    success: true,
    data: result.data,
  };
};

// Auto-run validation
export const env = validateEnv();
