import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class PublicUserResponseDto {
  @ApiProperty({ format: "uuid" })
  id: string;

  @ApiPropertyOptional({ format: "email" })
  email?: string;

  @ApiPropertyOptional({ example: "测试用户" })
  displayName?: string;
}

export class AuthTokenResponseDto {
  @ApiProperty()
  accessToken: string;

  @ApiProperty({ example: 3600 })
  expiresIn: number;

  @ApiProperty({ example: "bearer" })
  tokenType: string;

  @ApiProperty({ type: PublicUserResponseDto })
  user: PublicUserResponseDto;
}
