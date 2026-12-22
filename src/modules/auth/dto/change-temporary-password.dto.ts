import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class ChangeTemporaryPasswordDto {
  @ApiProperty({ description: 'Current temporary password', example: 'TemporaryPassword123', minLength: 8, maxLength: 72 })
  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  @MaxLength(72)
  currentPassword: string;

  @ApiProperty({ description: 'New password: uppercase, lowercase, number, and special character required', example: 'MySecurePassword@123', minLength: 8, maxLength: 72 })
  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  @MaxLength(72)
  newPassword: string;

  @ApiProperty({ description: 'Must match newPassword', example: 'MySecurePassword@123', minLength: 8, maxLength: 72 })
  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  @MaxLength(72)
  confirmPassword: string;
}
