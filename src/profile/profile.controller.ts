import { CurrentUser } from "@nestjs/authentication";
import { Body, Controller, Get, Patch, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { ApiCreatedEnvelope, ApiOkEnvelope } from "../common/swagger.js";
import type { SupabaseUser } from "../supabase/supabase-auth.js";
import { AccessToken } from "./access-token.decorator.js";
import {
  AvatarUploadResponseDto,
  AvatarUrlResponseDto,
  ProfileResponseDto,
} from "./profile.responses.js";
import {
  type AvatarUploadDto,
  avatarUploadSchema,
  type UpdateProfileDto,
  updateProfileSchema,
} from "./profile.schemas.js";
import { ProfileService } from "./profile.service.js";

@ApiTags("profile")
@ApiBearerAuth()
@Controller("profile")
export class ProfileController {
  constructor(private readonly profile: ProfileService) {}

  @Get("me")
  @ApiOperation({ summary: "获取当前用户资料" })
  @ApiOkEnvelope(ProfileResponseDto)
  get(@CurrentUser() user: SupabaseUser, @AccessToken() token: string) {
    return this.profile.get(user, token);
  }

  @Patch("me")
  @ApiOperation({ summary: "修改用户资料" })
  @ApiOkEnvelope(ProfileResponseDto)
  update(
    @CurrentUser() user: SupabaseUser,
    @AccessToken() token: string,
    @Body({ schema: updateProfileSchema }) dto: UpdateProfileDto,
  ) {
    return this.profile.update(user, token, dto);
  }

  @Post("avatar/upload-url")
  @ApiOperation({ summary: "创建头像直传地址" })
  @ApiCreatedEnvelope(AvatarUploadResponseDto)
  createAvatarUpload(
    @CurrentUser() user: SupabaseUser,
    @Body({ schema: avatarUploadSchema }) dto: AvatarUploadDto,
  ) {
    return this.profile.createAvatarUpload(user, dto);
  }

  @Get("avatar/url")
  @ApiOperation({ summary: "获取头像临时访问地址" })
  @ApiOkEnvelope(AvatarUrlResponseDto)
  avatarUrl(@CurrentUser() user: SupabaseUser, @Query("path") path: string) {
    return this.profile.avatarUrl(user, path);
  }
}
