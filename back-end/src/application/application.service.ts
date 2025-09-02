import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import mongoose, { Model } from 'mongoose';
import { CreateApplicationDto } from './dto/create-application.dto';
import { UpdateApplicationDto } from './dto/update-application.dto';
import { IApplication } from './interface/Application.interface';
import { ICondidate } from 'src/condidate/interface/condidate.interface';
import { IJobOffer } from 'src/job-offer/interface/JobOffer.interface';
import { MailerService } from '@nestjs-modules/mailer';


@Injectable()
export class ApplicationService {
  constructor(
    @InjectModel('Application') private readonly applicationModel: Model<IApplication>,
    @InjectModel('user') private readonly condidateModel: Model<ICondidate>,
    @InjectModel('JobOffer') private readonly jobOfferModel: Model<IJobOffer>,
    private readonly mailerService: MailerService,
  ) {}

  async create(createDto: CreateApplicationDto): Promise<IApplication> {
    const newApplication = new this.applicationModel({
      appliedAt: createDto.appliedAt || new Date(),
      condidateId: createDto.condidateId,
      jobOfferId: createDto.jobOfferId,
      cv: createDto.cv,
      status: createDto.status || 'pending',
      email: createDto.email,
      phone: createDto.phone,
    });

    const savedApplication = await newApplication.save();

    const condidateData = await this.condidateModel.findById(createDto.condidateId);
    if (!condidateData) throw new NotFoundException('Condidate not found');

    if (!condidateData.ApplicationId) condidateData.ApplicationId = [];
    condidateData.ApplicationId.push(savedApplication._id as mongoose.Types.ObjectId);
    await condidateData.save();

    return savedApplication;
  }

  // ✅ Return all without throwing 404
  async findAll(): Promise<IApplication[]> {
    return await this.applicationModel
      .find()
      .populate('condidateId', 'firstName lastName email phone')
.populate('jobOfferId', 'title')
      .exec();
  }

  async findOne(id: string): Promise<IApplication> {
    const application = await this.applicationModel.findById(id)
      .populate('condidateId', 'firstName lastName email phone')
.populate('jobOfferId', 'title')
      .exec();
    if (!application) throw new NotFoundException('Application not found');
    return application;
  }

  async update(id: string, updateDto: UpdateApplicationDto): Promise<IApplication> {
    const updated = await this.applicationModel.findByIdAndUpdate(id, updateDto, { new: true }).exec();
    if (!updated) throw new NotFoundException('Application not found');
    return updated;
  }

  async remove(id: string): Promise<{ message: string }> {
    const deleted = await this.applicationModel.findByIdAndDelete(id).exec();
    if (!deleted) throw new NotFoundException('Application not found');
    return { message: 'Application deleted successfully' };
  }

// Accept application and send email
async acceptApplication(appId: string) {
  const app = await this.applicationModel.findById(appId)
    .populate<{ condidateId: ICondidate; jobOfferId: IJobOffer }>('condidateId jobOfferId');

  if (!app) throw new NotFoundException('Application not found');

  // TypeScript now knows condidateId and jobOfferId are populated
  const condidate = app.condidateId as ICondidate;
  const job = app.jobOfferId as IJobOffer;

  app.status = 'accepted';
  await app.save();

  await this.mailerService.sendMail({
    to: condidate.email,
    subject: 'Job Application Update',
    text: `Dear ${condidate.firstName},

We are pleased to inform you that your application for the ${job.title} position has been accepted.

Best regards,
[HR team]`,
  });

  return { message: 'Application accepted and email sent' };
}

// Refuse application
async refuseApplication(appId: string) {
  const app = await this.applicationModel.findById(appId)
    .populate<{ condidateId: ICondidate; jobOfferId: IJobOffer }>('condidateId jobOfferId');

  if (!app) throw new NotFoundException('Application not found');

  const condidate = app.condidateId as ICondidate;
  const job = app.jobOfferId as IJobOffer;

  await this.mailerService.sendMail({
    to: condidate.email,
    subject: 'Update on Your Job Application',
    text: `Dear ${condidate.firstName},

Thank you for your interest in the ${job.title} position. We regret to inform you that your application was not selected.

Best regards,
[HR team]`,
  });

  await this.applicationModel.findByIdAndDelete(appId);

  return { message: 'Application refused, email sent and removed from DB' };
}
}



