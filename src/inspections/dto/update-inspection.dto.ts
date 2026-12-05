import { OmitType, PartialType } from '@nestjs/mapped-types';
import {
  IsLatitudeValue,
  IsLongitudeValue,
} from '../../common/utils/coordinates.js';
import { CreateInspectionDto } from './create-inspection.dto.js';

export class UpdateInspectionDto extends PartialType(
  OmitType(CreateInspectionDto, ['latitude', 'longitude']),
  { skipNullProperties: false },
) {
  // Redeclared so that they still have to be sent as a pair
  @IsLatitudeValue()
  latitude?: number;

  @IsLongitudeValue()
  longitude?: number;
}
