import { ArrayMaxSize, ArrayUnique, IsArray, IsUUID } from 'class-validator';

export class SelectMediaDto {
  // The complete set of files to show publicly; an empty list shows none
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  media_ids: string[];
}
