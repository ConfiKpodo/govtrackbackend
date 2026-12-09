import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateExpenditureDto } from './create-expenditure.dto.js';

export class UpdateExpenditureDto extends PartialType(
  OmitType(CreateExpenditureDto, ['save_as_draft']),
  { skipNullProperties: false },
) {}
