import { BadRequestException, Body, Controller, Delete, Get, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { Roles } from '../common/decorators/roles.decorator';
import {
  allowedLevels, CONFIGURABLE_ROLES, ConfigurableRole, Level, LEVELS, MODULE_KEYS, ModuleKey,
} from '../common/permissions';
import { PermissionsService } from '../common/services/permissions.service';

class SetPermissionDto {
  @IsIn(CONFIGURABLE_ROLES)
  role: ConfigurableRole;

  @IsIn(MODULE_KEYS)
  module: ModuleKey;

  @IsIn(LEVELS)
  level: Level;
}

@ApiTags('Role permissions (Admin)')
@ApiBearerAuth()
@Roles('admin')
@Controller('permissions')
export class PermissionsController {
  constructor(private readonly permissions: PermissionsService) {}

  @Get()
  async list() {
    const levels = await Promise.all(CONFIGURABLE_ROLES.map((role) => this.permissions.forRole(role)));
    return MODULE_KEYS.map((module) => ({
      module,
      roles: Object.fromEntries(
        CONFIGURABLE_ROLES.map((role, i) => [
          role,
          { level: levels[i][module], allowed: allowedLevels(role, module) },
        ]),
      ),
    }));
  }

  @Put()
  async set(@Body() dto: SetPermissionDto) {
    if (!allowedLevels(dto.role, dto.module).includes(dto.level)) {
      throw new BadRequestException(`"${dto.level}" is not available for ${dto.role} on ${dto.module}.`);
    }
    await this.permissions.set(dto.role, dto.module, dto.level);
    return this.list();
  }

  @Delete()
  async reset() {
    await this.permissions.reset();
    return this.list();
  }
}
