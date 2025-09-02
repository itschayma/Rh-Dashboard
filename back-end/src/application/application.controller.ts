import { 
  Controller, Get, Post, Body, Patch, Param, Delete, 
  UseInterceptors, UploadedFile, BadRequestException, NotFoundException 
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApplicationService } from './application.service';
import { CreateApplicationDto } from './dto/create-application.dto';
import { UpdateApplicationDto } from './dto/update-application.dto';

@Controller('application')
export class ApplicationController {
  constructor(private readonly applicationService: ApplicationService) {}

  @Post()
  @UseInterceptors(FileInterceptor('cv'))
  async create(@UploadedFile() cv: Express.Multer.File, @Body() createApplicationDto: CreateApplicationDto) {
    if (!createApplicationDto.condidateId || !createApplicationDto.jobOfferId) {
      throw new BadRequestException("Candidate and Job Offer ID are required");
    }

    if (cv) createApplicationDto.cv = cv.filename;

    const application = await this.applicationService.create(createApplicationDto);
    return { success: true, data: application };
  }

  @Get()
  async findAll() {
    const applications = await this.applicationService.findAll();
    return { success: true , data : applications}
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return await this.applicationService.findOne(id);
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() updateApplicationDto: UpdateApplicationDto) {
    return await this.applicationService.update(id, updateApplicationDto);
  }

  @Patch(':id/status')
  async updateStatus(@Param('id') id: string, @Body('status') status: 'accepted' | 'refused') {
    if (status === 'accepted') return await this.applicationService.acceptApplication(id);
    if (status === 'refused') return await this.applicationService.refuseApplication(id);
    throw new BadRequestException('Status must be either "accepted" or "refused"');
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    return await this.applicationService.remove(id);
  }
}







