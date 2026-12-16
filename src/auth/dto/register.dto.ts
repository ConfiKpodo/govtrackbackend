import { OmitType } from '@nestjs/swagger';
import { CreateUserDto } from '../../users/dto/create-user.dto.js';

// Registration does not choose an organisation: that decides which projects a
// user can reach. POST /users accepts one
export class RegisterDto extends OmitType(CreateUserDto, [
  'ministry_id',
  'agency_id',
]) {}
