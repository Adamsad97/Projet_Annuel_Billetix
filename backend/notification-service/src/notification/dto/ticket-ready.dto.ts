import { Type } from 'class-transformer';
import { IsArray, IsEmail, IsOptional, IsString, ValidateNested } from 'class-validator';

class TicketReadyItemDto {
  @IsString()
  ticketNumber: string;

  @IsString()
  categoryName: string;

  @IsString()
  @IsOptional()
  seatInfo?: string;

  @IsString()
  @IsOptional()
  pdfBase64?: string;

  @IsString()
  @IsOptional()
  filename?: string;
}

export class TicketReadyDto {
  @IsEmail()
  email: string;

  @IsString()
  firstName: string;

  @IsString()
  eventName: string;

  @IsString()
  eventDate: string;

  @IsString()
  eventVenue: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TicketReadyItemDto)
  tickets: TicketReadyItemDto[];
}
