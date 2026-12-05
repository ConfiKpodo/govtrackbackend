import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsNumber, Max, Min, ValidateIf } from 'class-validator';

// GPS values come as a pair: both or neither. Multipart forms send numbers as
// strings; blank strings are left alone so that they are rejected, not read as 0
function IsCoordinate(limit: number) {
  return applyDecorators(
    ValidateIf(
      (dto) => dto.latitude !== undefined || dto.longitude !== undefined,
    ),
    Transform(({ value }) =>
      typeof value === 'string' && value.trim() !== '' ? Number(value) : value,
    ),
    IsNumber({ maxDecimalPlaces: 7 }),
    Min(-limit),
    Max(limit),
  ) as PropertyDecorator;
}

export const IsLatitudeValue = () => IsCoordinate(90);
export const IsLongitudeValue = () => IsCoordinate(180);
