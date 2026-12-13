import { IsDateString, IsEmail, IsNumber, IsOptional, IsString, IsUUID, Matches, Min } from 'class-validator';

export class TicketPdfDto {
  @IsUUID()
  ticket_id: string;

  @IsString()
  reference: string;

  @IsUUID()
  order_id: string;

  @IsString()
  event_name: string;

  @IsDateString()
  event_start_at: string;

  @IsString()
  @IsOptional()
  event_timezone?: string | null;

  @IsString()
  event_venue_name: string;

  @IsString()
  event_venue_address: string;

  @IsString()
  event_city: string;

  @IsString()
  artist_name: string;

  @IsString()
  ticket_category_name: string;

  @IsNumber()
  @Min(0)
  unit_price_ttc: number;

  @IsString()
  @IsOptional()
  seat_info?: string | null;

  @IsString()
  holder_first_name: string;

  @IsString()
  holder_last_name: string;

  @IsEmail()
  buyer_email: string;

  @IsString()
  @Matches(/^data:image\/png;base64,/, { message: 'qr_code_url doit être un QR PNG en base64.' })
  qr_code_url: string;
}
