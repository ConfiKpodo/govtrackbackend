import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';

import { UsersService } from './users.service.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { Permissions } from '../common/decorators/permissions.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';

@Controller('users')
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Get()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('users.read')
  findAll() {
    return this.usersService.findAll();
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('users.read')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.usersService.findOne(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('users.update')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.usersService.update(id, dto, actorId);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('users.delete')
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('id') actorId: string) {
    return this.usersService.remove(id, actorId);
  }

  @Post()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('users.create')
  create(@Body() dto: CreateUserDto) {
    return this.usersService.create(dto);
  }

  @Post(':userId/roles/:roleId')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('users.assign_roles')
  assignRole(@Param('userId', ParseUUIDPipe) userId: string, @Param('roleId', ParseUUIDPipe) roleId: string) {
    return this.usersService.assignRole(userId, roleId);
  }

  // GET USER ROLES
  @Get(':userId/roles')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('users.read_roles')
  getUserRoles(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.usersService.getUserRoles(userId);
  }

  // REMOVE ROLE FROM USER
  @Delete(':userId/roles/:roleId')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('users.remove_roles')
  removeRole(@Param('userId', ParseUUIDPipe) userId: string, @Param('roleId', ParseUUIDPipe) roleId: string) {
    return this.usersService.removeRole(userId, roleId);
  }
}
