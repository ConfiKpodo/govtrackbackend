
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

import { PermissionsService } from './permissions.service.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Permissions } from '../common/decorators/permissions.decorator.js';
import { CreatePermissionDto } from './dto/create-permission.dto.js';
import { UpdatePermissionDto } from './dto/update-permission.dto.js';

@Controller('permissions')
export class PermissionsController {
  constructor(
    private readonly permissionsService: PermissionsService,
  ) {}

  // GET ALL PERMISSIONS
  @Get()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('permissions.read')
  findAll() {
    return this.permissionsService.findAll();
  }

  // GET ONE PERMISSION BY ID
  @Get(':id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('permissions.read')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.permissionsService.findOne(id);
  }

  // GET PERMISSION WITH ASSOCIATED ROLES
  @Get(':id/roles')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('permissions.read_roles')
  findPermissionWithRoles(@Param('id', ParseUUIDPipe) id: string) {
    return this.permissionsService.findPermissionWithRoles(id);
  }


@Post()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('permissions.create')
create(@Body() dto: CreatePermissionDto) {
  return this.permissionsService.create(dto);
}


@Patch(':id')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('permissions.update')
update(
  @Param('id', ParseUUIDPipe) id: string,
  @Body() dto: UpdatePermissionDto,
) {
  return this.permissionsService.update(id, dto);
}


@Delete(':id')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('permissions.delete')
remove(@Param('id', ParseUUIDPipe) id: string) {
  return this.permissionsService.remove(id);
}

}
