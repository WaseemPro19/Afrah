// WeatherController — GET /api/public/weather?date=YYYY-MM-DD: توقعات الطقس ليوم المناسبة، وهو مسار عام للعميل.
// يرجع دائماً 200، وإذا لا توجد توقعات يرجع available=false.
import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Matches } from 'class-validator';
import { WeatherService } from './weather.service.js';

export class WeatherQuery {
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'صيغة التاريخ YYYY-MM-DD' }) date!: string;
}

@ApiTags('weather') @Controller()
export class WeatherController {
  constructor(private readonly weather: WeatherService) {}
  @Get('public/weather') forecast(@Query() q: WeatherQuery) { return this.weather.forDate(q.date); }
}
