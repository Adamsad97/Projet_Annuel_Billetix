import { IsEmail, IsString } from 'class-validator';

export class ResaleListedDto {
  @IsEmail()
  email: string;

  @IsString()
  firstName: string;

  @IsString()
  eventName: string;

  @IsString()
  resalePrice: string;

  /** Ce que le vendeur recevra une fois le billet vendu, et la part en pourcentage. */
  @IsString()
  refundAmount: string;

  @IsString()
  refundPercent: string;
}
