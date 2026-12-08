import { join } from "node:path";
import { AuthenticationModule } from "@nestjs/authentication";
import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import {
  FileMailTransport,
  FileTemplateEngine,
  MailModule,
  MailTransport,
  SmtpTransport,
} from "@nestjs/mail";
import { createObserveModule } from "@nestjs/observe";
import { AiController } from "./ai/ai.controller.js";
import { AiService } from "./ai/ai.service.js";
import { AppController } from "./app.controller.js";
import { AppService } from "./app.service.js";
import { AuthController } from "./auth/auth.controller.js";
import { AuthService } from "./auth/auth.service.js";
import { VerificationMail } from "./mail/verification.mail.js";
import { ProfileController } from "./profile/profile.controller.js";
import { ProfileService } from "./profile/profile.service.js";
import { SupabaseService } from "./supabase/supabase.service.js";
import { SupabaseAuth } from "./supabase/supabase-auth.js";
import { TransactionsController } from "./transactions/transactions.controller.js";
import { TransactionsService } from "./transactions/transactions.service.js";

export const { ObserveModule, ObserveInstrument } = createObserveModule({
  skipInstrumentation: (instance) => instance instanceof MailTransport,
});

@Module({
  imports: [
    ConfigModule.forRoot(),
    AuthenticationModule.forRoot({}),
    MailModule.forRootAsync({
      useFactory: () => ({
        transport: process.env.SMTP_URL
          ? new SmtpTransport({ url: process.env.SMTP_URL })
          : process.env.NODE_ENV === "production"
            ? (() => {
                throw new Error("SMTP_URL is required in production");
              })()
            : new FileMailTransport({ directory: "var/mail" }),
        templates: new FileTemplateEngine({
          dir: join(import.meta.dirname, "mail/templates"),
          layout: "layout",
          cache: process.env.NODE_ENV === "production",
        }),
        from: process.env.MAIL_FROM ?? "Life AI <no-reply@life-ai.local>",
      }),
    }),
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY,
      appSecret: process.env.OBSERVE_APP_SECRET,
      serviceId: "liveai-dev",
    }),
  ],
  controllers: [
    AppController,
    AuthController,
    ProfileController,
    TransactionsController,
    AiController,
  ],
  providers: [
    AppService,
    SupabaseAuth,
    SupabaseService,
    AuthService,
    ProfileService,
    VerificationMail,
    TransactionsService,
    AiService,
  ],
})
export class AppModule {}
