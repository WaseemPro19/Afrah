// UsersController — إدارة المستخدمين (للأدمن فقط): عرض، إضافة، تعديل، حذف.
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard, RolesGuard } from "../common/guards.js";
import { Roles, type AuthUser } from "../common/roles.js";
import { CurrentUser } from "../common/current-user.js";
import { CreateUserDto, UpdateUserDto } from "./users.dto.js";
import { UsersService } from "./users.service.js";

@ApiTags("users")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("ADMIN")
@Controller("users")
export class UsersController {
  constructor(private readonly users: UsersService) {}
  @Get() list() {
    return this.users.list();
  }
  @Post() create(@Body() dto: CreateUserDto) {
    return this.users.create(dto);
  }
  @Patch(":id") update(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: UpdateUserDto,
  ) {
    return this.users.update(id, dto);
  }
  @Delete(":id") remove(
    @Param("id", ParseIntPipe) id: number,
    @CurrentUser() u: AuthUser,
  ) {
    return this.users.remove(id, u.id);
  }
}
