import type { Request } from 'express';
import type { Response } from 'express';
import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import ms, { StringValue } from 'ms';

import type { EnvironmentVariables } from 'src/config/env.validation';

import { AUTH_COOKIES } from './constants/auth.constants';
import { refreshCookieOptions } from './refresh-cookie';

import { AuthService } from './auth.service';
import { Auth } from './decorators/auth.decorator';
import { AuthType } from './enums/auth-type.enum';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

@Controller('auth')
export class AuthController {
  private readonly production: boolean;
  private readonly refreshMaxAge: number;

  constructor(
    private readonly authService: AuthService,
    config: ConfigService<EnvironmentVariables, true>,
  ) {
    this.production = config.get('NODE_ENV', { infer: true }) === 'production';
    this.refreshMaxAge = ms(
      config.get('JWT_REFRESH_EXPIRY', { infer: true }) as StringValue,
    );
  }

  @Auth(AuthType.None)
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() registerDto: RegisterDto) {
    const result = await this.authService.register(registerDto);

    return {
      userId: result.id,
    };
  }

  @Auth(AuthType.None)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() loginDto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(loginDto);

    res.cookie(
      AUTH_COOKIES.REFRESH_TOKEN,
      result.refreshToken,
      refreshCookieOptions(this.production, this.refreshMaxAge),
    );

    return {
      accessToken: result.accessToken,
      user: result.user,
    };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(
      AUTH_COOKIES.REFRESH_TOKEN,
      refreshCookieOptions(this.production),
    );

    return null;
  }

  @Auth(AuthType.None)
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken = req.cookies?.[AUTH_COOKIES.REFRESH_TOKEN] as
      | string
      | undefined;

    try {
      return await this.authService.refresh(refreshToken);
    } catch (err) {
      res.clearCookie(
        AUTH_COOKIES.REFRESH_TOKEN,
        refreshCookieOptions(this.production),
      );

      throw err;
    }
  }
}
