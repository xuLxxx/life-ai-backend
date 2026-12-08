import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class ProfileResponseDto {
  @ApiProperty({ format: "uuid" })
  id: string;

  @ApiProperty({
    nullable: true,
    example: "z***@example.com",
    description: "已脱敏的邮箱地址",
  })
  email: string | null;

  @ApiProperty({ example: "测试用户" })
  displayName: string;

  @ApiPropertyOptional({ nullable: true, example: "个人简介" })
  bio?: string | null;

  @ApiPropertyOptional({ nullable: true, example: "uuid/avatar-1.png" })
  avatarPath?: string | null;

  @ApiProperty({ format: "date-time" })
  createdAt: string;

  @ApiProperty({ format: "date-time" })
  updatedAt: string;
}

export class AvatarUploadResponseDto {
  @ApiProperty({ example: "550e8400-e29b-41d4-a716-446655440000/avatar-1.png" })
  path: string;

  @ApiProperty({ description: "上传令牌" })
  token: string;

  @ApiProperty({ example: "avatars" })
  bucket: string;
}

export class AvatarUrlResponseDto {
  @ApiProperty({ format: "uri" })
  url: string;

  @ApiProperty({ example: 3600 })
  expiresIn: number;
}
