
import {
    Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';

import { RolesService } from './roles.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { Permissions } from '../common/decorators/permissions.decorator.js';
import { CreateRoleDto } from './dto/create-role.dto.js';
import { UpdateRoleDto } from './dto/update-role.dto.js';

@Controller('roles')
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  // GET ALL ROLES
  @Get()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('roles.read')
  findAll() {
    return this.rolesService.findAll();
  }

  // GET ONE ROLE BY ID
  @Get(':id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('roles.read')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.rolesService.findOne(id);
  }

  // GET ROLE WITH ASSOCIATED PERMISSIONS
  @Get(':id/permissions')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('roles.read_permissions')
  findRoleWithPermissions(@Param('id', ParseUUIDPipe) id: string) {
    return this.rolesService.findRoleWithPermissions(id);
  }

  // ASSIGN PERMISSION TO ROLE
  @Post(':roleId/permissions/:permissionId')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('roles.assign_permissions')
  assignPermission(
    @Param('roleId', ParseUUIDPipe) roleId: string,
    @Param('permissionId', ParseUUIDPipe) permissionId: string,
  ) {
    return this.rolesService.assignPermission(roleId, permissionId);
  }


@Post()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('roles.create')
create(@Body() dto: CreateRoleDto) {
  return this.rolesService.create(dto);
}


@Patch(':id')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('roles.update')
update(
  @Param('id', ParseUUIDPipe) id: string,
  @Body() dto: UpdateRoleDto,
) {
  return this.rolesService.update(id, dto);
}


@Delete(':id')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('roles.delete')
remove(@Param('id', ParseUUIDPipe) id: string) {
  return this.rolesService.remove(id);
}


@Delete(':roleId/permissions/:permissionId')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('roles.remove_permissions')
removePermission(
  @Param('roleId', ParseUUIDPipe) roleId: string,
  @Param('permissionId', ParseUUIDPipe) permissionId: string,
) {
  return this.rolesService.removePermission(roleId, permissionId);
}

}
