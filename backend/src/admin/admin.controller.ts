import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards, ValidationPipe } from '@nestjs/common';
import { ApiHeader, ApiTags } from '@nestjs/swagger';
import { UserId } from '@src/auth/decorators/userId.decorator';
import { AdminGuard } from '@src/auth/guards/admin.guard';
import { LoggedGuard } from '@src/auth/guards/logged.guard';
import { UserResponseDto } from '@src/users/dto/user-response.dto';
import { AdminService } from './admin.service';
import { PaginationQueryDto } from './dto/paginationQuery.dto';
import { UpdateRoleDto } from './dto/updateRole.dto';

const transformPipe = new ValidationPipe({ transform: true });

@ApiTags('admin')
@UseGuards(LoggedGuard, AdminGuard)
@ApiHeader({ name: 'Authorization', description: 'Token received from login endpoint', example: 'Bearer <Token>' })
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('stats')
  async getStats() {
    return await this.adminService.getStats();
  }

  @Get('users')
  async findUsers(@Query(transformPipe) query: PaginationQueryDto) {
    return await this.adminService.findUsers(query);
  }

  @Patch('users/:id/role')
  async updateRole(@UserId() adminId: string, @Param('id') id: string, @Body() { role }: UpdateRoleDto) {
    return new UserResponseDto(await this.adminService.updateRole(adminId, id, role));
  }

  @Delete('users/:id')
  async removeUser(@UserId() adminId: string, @Param('id') id: string) {
    await this.adminService.removeUser(adminId, id);
  }

  @Get('domains')
  async findDomains(@Query(transformPipe) query: PaginationQueryDto) {
    return await this.adminService.findDomains(query);
  }

  @Post('domains/:id/refresh')
  async refreshDomain(@Param('id') id: string) {
    return await this.adminService.refreshDomain(id);
  }

  @Delete('domains/:id')
  async removeDomain(@UserId() adminId: string, @Param('id') id: string) {
    await this.adminService.removeDomain(adminId, id);
  }

  @Get('queue')
  async getQueue() {
    return await this.adminService.getQueue();
  }

  @Post('queue/retry')
  async retryFailedJobs() {
    await this.adminService.retryFailedJobs();
  }
}
