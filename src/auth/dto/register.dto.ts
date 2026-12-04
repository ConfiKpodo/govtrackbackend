import { OmitType } from '@nestjs/mapped-types';
import { CreateUserDto } from '../../users/dto/create-user.dto.js';

// Registration is public, so it cannot choose an organisation: that decides
// which projects a user can reach
export class RegisterDto extends OmitType(CreateUserDto, [
  'ministry_id',
  'agency_id',
]) {}
