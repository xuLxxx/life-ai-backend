import { Controller, Get } from "@nestjs/common";
import { AppService } from "./app.service.js";
import { ApiOkEnvelope } from "./common/swagger.js";

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOkEnvelope({ type: "string", example: "Hello World!" })
  getHello(): string {
    return this.appService.getHello();
  }
}
