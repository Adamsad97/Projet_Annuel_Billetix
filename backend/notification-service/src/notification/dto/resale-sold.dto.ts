import { IsEmail, IsString } from 'class-validator';

export class ResaleSoldDto {
  @IsEmail()
  email: string;

  @IsString()
  firstName: string;

  @IsString()
  eventName: string;

  @IsString()
  resalePrice: string;

  /** Part du prix de revente rendue au vendeur ; le reste est conservé par la plateforme. */
  @IsString()
  refundAmount: string;
}
