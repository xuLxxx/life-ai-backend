import { Public } from "@nestjs/authentication";
import { Controller, Get, Query, Res } from "@nestjs/common";
import type { Response } from "express";
import { AuthService } from "./auth.service.js";

@Public()
@Controller()
export class VerificationController {
  constructor(private readonly auth: AuthService) {}

  @Get("verify-email")
  async verifyEmail(
    @Query("token_hash") tokenHash: string,
    @Query("type") type: string,
    @Query("redirect_to") redirectTo: string,
    @Res() response: Response,
  ) {
    return this.handleVerification(tokenHash, type, redirectTo, response);
  }

  private async handleVerification(
    tokenHash: string,
    type: string,
    redirectTo: string,
    response: Response,
  ) {
    try {
      if (type !== "signup" && type !== "magiclink") {
        return response.redirect(
          this.frontendPage("/auth/verify-mail-failed", "验证类型无效"),
        );
      }
      await this.auth.verify(tokenHash, type);
      return response.redirect(this.safeRedirect(redirectTo));
    } catch {
      return response.redirect(
        this.frontendPage(
          "/auth/verify-mail-failed",
          "验证链接无效或已过期，请重新发送验证邮件",
        ),
      );
    }
  }

  private frontendPage(path: string, message?: string) {
    const base =
      process.env.AUTH_VERIFICATION_REDIRECT ?? process.env.WEB_ORIGIN;
    const url = new URL(path, base ?? "http://localhost");
    if (message) url.searchParams.set("message", message);
    return base ? url.toString() : `${url.pathname}${url.search}`;
  }

  private safeRedirect(value: string) {
    try {
      const allowed =
        process.env.AUTH_VERIFICATION_REDIRECT ?? process.env.WEB_ORIGIN;
      if (!allowed || !value) return this.frontendPage("/auth/verified");
      const origin = new URL(allowed);
      const target = new URL(value);
      return target.origin === origin.origin
        ? target.toString()
        : origin.toString();
    } catch {
      return this.frontendPage("/auth/verified");
    }
  }
}
