import { CreateMessageDto } from '../dto/create-message.dto';
export declare class MessageIngestionService {
    normalize(dto: CreateMessageDto): import("./normalized-message").NormalizedMessage;
}
