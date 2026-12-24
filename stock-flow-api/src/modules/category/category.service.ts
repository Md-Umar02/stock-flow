import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/modules/prisma/prisma.service';
import { CreateCategoryDto } from './category.dto';

@Injectable()
export class CategoryService {
  constructor(private prisma: PrismaService) {}

  async createCategory(createCategoryDto: CreateCategoryDto): Promise<any> {
    return await this.prisma.category.create({
      data: createCategoryDto,
    });
  }

  async getCategory() {
    return await this.prisma.category.findMany();
  }
}
