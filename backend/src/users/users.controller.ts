import { Body, Controller, Delete, Get, Patch, Post, UseGuards } from '@nestjs/common';
import { UsersService } from './users.service';
import { UserRegisterDto } from './dto/user-register.dto';
import { UserResponseDto } from './dto/user-response.dto';
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { LoggedGuard } from '@src/auth/guards/logged.guard';
import { UserId } from '@src/auth/decorators/userId.decorator';
import { ThrottlerGuard } from '@nestjs/throttler';
import { SessionId } from '@src/auth/decorators/sessionId.decorator';
import { UserUpdateDto } from './dto/user-update.dto';
import { UserChangePasswordDto } from './dto/user-change-password.dto';
import { UserDeleteDto } from './dto/user-delete.dto';
import { UserRegisterResponseDto } from './dto/user-register-response.dto';

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @ApiCreatedResponse({ type: UserRegisterResponseDto })
  @UseGuards(ThrottlerGuard)
  @Post('register')
  async register(@Body() { email, password }: UserRegisterDto): Promise<UserRegisterResponseDto> {
    const { user, accessToken } = await this.usersService.registerUser({ email, password });
    return new UserRegisterResponseDto(user, accessToken);
  }

  @UseGuards(LoggedGuard)
  @ApiOkResponse({ type: UserResponseDto })
  @Get('me')
  async me(@UserId() userId: string): Promise<UserResponseDto> {
    const user = await this.usersService.findUserById(userId);
    return new UserResponseDto(user);
  }

  @UseGuards(LoggedGuard)
  @ApiOkResponse({ type: UserResponseDto })
  @Patch('me')
  async update(
    @UserId() userId: string,
    @Body() { firstName, lastName, emailNotifications }: UserUpdateDto,
  ): Promise<UserResponseDto> {
    const user = await this.usersService.updateUser(userId, { firstName, lastName, emailNotifications });
    return new UserResponseDto(user);
  }

  @UseGuards(ThrottlerGuard, LoggedGuard)
  @ApiOkResponse({ description: 'Changes the password and removes all other sessions' })
  @Patch('me/password')
  async changePassword(
    @UserId() userId: string,
    @SessionId() sessionId: string,
    @Body() { currentPassword, newPassword }: UserChangePasswordDto,
  ) {
    await this.usersService.changePassword(userId, sessionId, currentPassword, newPassword);
  }

  @UseGuards(ThrottlerGuard, LoggedGuard)
  @ApiCreatedResponse({ description: 'Sends a new link that verifies the email' })
  @Post('me/verification-email')
  async sendVerificationEmail(@UserId() userId: string) {
    await this.usersService.sendVerificationEmail(userId);
  }

  @UseGuards(ThrottlerGuard, LoggedGuard)
  @ApiOkResponse({ description: 'Removes the account with all its data' })
  @Delete('me')
  async deleteAccount(@UserId() userId: string, @Body() { password }: UserDeleteDto) {
    await this.usersService.deleteAccount(userId, password);
  }
}
