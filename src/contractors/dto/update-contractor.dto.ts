import { PartialType } from '@nestjs/swagger';
import { CreateContractorDto } from './create-contractor.dto.js';

export class UpdateContractorDto extends PartialType(CreateContractorDto, {
  skipNullProperties: false,
}) {}
