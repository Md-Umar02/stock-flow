import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  activeIndia,
  activeIndianCity,
  activeIndianState,
} from './location.constant';

const option = { id: true, name: true } as const;
const alphabetical = [{ name: 'asc' }, { id: 'asc' }] as const;

@Injectable()
export class LocationService {
  constructor(private readonly prisma: PrismaService) {}

  async getCountries() {
    const data = await this.prisma.countries.findMany({
      where: activeIndia,
      select: { ...option, isoCode: true },
      orderBy: [...alphabetical],
    });
    return { status: true, message: 'Countries retrieved successfully', data };
  }

  async getStates(countryId: number) {
    const country = await this.prisma.countries.findFirst({
      where: { id: countryId, ...activeIndia },
      select: { id: true },
    });
    if (!country)
      throw new NotFoundException('Active Indian country not found');

    const data = await this.prisma.states.findMany({
      where: { countryId, ...activeIndianState },
      select: option,
      orderBy: [...alphabetical],
    });
    return { status: true, message: 'States retrieved successfully', data };
  }

  async getCities(stateId: number) {
    const state = await this.prisma.states.findFirst({
      where: { id: stateId, ...activeIndianState },
      select: { id: true },
    });
    if (!state) throw new NotFoundException('Active Indian state not found');

    const data = await this.prisma.cities.findMany({
      where: { stateId, ...activeIndianCity },
      select: option,
      orderBy: [...alphabetical],
    });
    return { status: true, message: 'Cities retrieved successfully', data };
  }
}
