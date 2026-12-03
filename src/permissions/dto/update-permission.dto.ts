
import { PartialType } from '@nestjs/mapped-types';
import { CreatePermissionDto } from './create-permission.dto.js';

// skipNullProperties: false makes `name: null` fail validation instead of
// reaching the database, while omitted fields stay optional.
export class UpdatePermissionDto extends PartialType(CreatePermissionDto, {
  skipNullProperties: false,
}) {}
