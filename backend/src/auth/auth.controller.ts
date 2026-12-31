import { Body, Controller, Logger, Post, UnauthorizedException, UseGuards } from '@nestjs/common';
import { UserLoginDto } from './dto/userLoginDto';
import { AuthService } from './auth.service';
import { ApiCreatedResponse, ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { ForgotPasswordDto } from './dto/forgotPasswordDto';
import { ResetPasswordDto } from './dto/resetPasswordDto';
import { VerifyEmailDto } from './dto/verifyEmailDto';
import { UsersService } from '@src/users/users.service';
import { LoginResponseDto } from './dto/loginResponseDto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);
  constructor(
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
  ) {}

  @ApiCreatedResponse({ type: LoginResponseDto })
  @UseGuards(ThrottlerGuard)
  @Post('login')
  async login(@Body() loginDto: UserLoginDto): Promise<LoginResponseDto> {
    this.logger.debug(`Login attempt for ${loginDto.email}`);
    const user = await this.authService.validateUser(loginDto.email, loginDto.password);
    if (!user) {
      this.logger.debug(`Login attempt failed for ${loginDto.email}`);
      throw new UnauthorizedException('Invalid credentials');
    }

    this.logger.log(`Login attempt succeeded for ${loginDto.email}`);
    return this.authService.login(user);
  }

  @ApiCreatedResponse({ description: 'Sends a link that allows to set a new password, if the account exists' })
  @UseGuards(ThrottlerGuard)
  @Post('forgot-password')
  forgotPassword(@Body() { email }: ForgotPasswordDto) {
    // not awaited, because response time would reveal whether the account exists
    this.usersService
      .sendPasswordResetEmail(email)
      .catch((error: Error) => this.logger.warn(`Password reset email was not sent: ${error.message}`));
  }

  @ApiCreatedResponse({ description: 'Sets a new password and removes all sessions' })
  @UseGuards(ThrottlerGuard)
  @Post('reset-password')
  async resetPassword(@Body() { token, password }: ResetPasswordDto) {
    await this.usersService.resetPassword(token, password);
  }

  @UseGuards(ThrottlerGuard)
  @Post('verify-email')
  async verifyEmail(@Body() { token }: VerifyEmailDto) {
    await this.usersService.verifyEmail(token);
  }
}
