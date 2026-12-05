import { OmitType, PartialType } from '@nestjs/mapped-types';
import {
  IsLatitudeValue,
  IsLongitudeValue,
} from '../../common/utils/coordinates.js';
import { UploadMediaDto } from './upload-media.dto.js';

// The details of a file. To replace the file itself, delete it and upload again
export class UpdateMediaDto extends PartialType(
  OmitType(UploadMediaDto, ['inspection_id', 'latitude', 'longitude']),
) {
  @IsLatitudeValue()
  latitude?: number;

  @IsLongitudeValue()
  longitude?: number;
}
