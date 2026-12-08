import type { Type } from "@nestjs/common";
import { applyDecorators } from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiExtraModels,
  ApiInternalServerErrorResponse,
  ApiOkResponse,
  ApiProperty,
  getSchemaPath,
  type SchemaObject,
} from "@nestjs/swagger";

export class ApiSuccessResponseDto {
  @ApiProperty({ example: 200 })
  code: number;

  @ApiProperty({ enum: [true], example: true })
  success: true;

  @ApiProperty({ example: "操作成功" })
  message: string;

  @ApiProperty({
    type: "object",
    additionalProperties: true,
    nullable: true,
    description: "接口返回的数据，实际结构由各接口响应 schema 定义",
  })
  data: unknown;
}

export class ApiErrorResponseDto {
  @ApiProperty({ example: 400 })
  code: number;

  @ApiProperty({ enum: [false], example: false })
  success: false;

  @ApiProperty({ example: "请求失败" })
  message: string;

  @ApiProperty({
    type: "object",
    additionalProperties: true,
    nullable: true,
    enum: [null],
    example: null,
  })
  data: null;
}

function envelopeSchema(data: Type<unknown> | SchemaObject): SchemaObject {
  const dataSchema =
    typeof data === "function" ? { $ref: getSchemaPath(data) } : data;

  return {
    allOf: [
      { $ref: getSchemaPath(ApiSuccessResponseDto) },
      { properties: { data: dataSchema } },
    ],
  };
}

export function ApiOkEnvelope(
  data: Type<unknown> | SchemaObject,
  description = "请求成功",
) {
  const models = typeof data === "function" ? [data] : [];
  return applyDecorators(
    ApiExtraModels(ApiSuccessResponseDto, ApiErrorResponseDto, ...models),
    ApiOkResponse({ description, schema: envelopeSchema(data) }),
    ApiBadRequestResponse({ type: ApiErrorResponseDto }),
    ApiInternalServerErrorResponse({ type: ApiErrorResponseDto }),
  );
}

export function ApiCreatedEnvelope(
  data: Type<unknown> | SchemaObject,
  description = "创建成功",
) {
  const models = typeof data === "function" ? [data] : [];
  return applyDecorators(
    ApiExtraModels(ApiSuccessResponseDto, ApiErrorResponseDto, ...models),
    ApiCreatedResponse({ description, schema: envelopeSchema(data) }),
    ApiBadRequestResponse({ type: ApiErrorResponseDto }),
    ApiInternalServerErrorResponse({ type: ApiErrorResponseDto }),
  );
}
