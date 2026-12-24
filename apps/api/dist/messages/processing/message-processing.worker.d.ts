import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ClassificationService } from '../classification/classification.service';
import { ProcessingJobsService } from './processing-jobs.service';
import { ProcessingSettings } from './processing-settings.service';
export declare class MessageProcessingWorker implements OnModuleInit, OnModuleDestroy {
    private readonly prisma;
    private readonly jobs;
    private readonly classifier;
    private readonly settings;
    private readonly logger;
    private timer?;
    private polling;
    private stopping;
    private currentPoll?;
    constructor(prisma: PrismaService, jobs: ProcessingJobsService, classifier: ClassificationService, settings: ProcessingSettings);
    onModuleInit(): void;
    onModuleDestroy(): Promise<void>;
    poll(): Promise<void>;
    private runPoll;
    processOne(): Promise<boolean>;
}
