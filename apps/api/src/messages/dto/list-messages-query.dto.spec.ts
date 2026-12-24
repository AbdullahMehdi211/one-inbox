import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListMessagesQueryDto } from './list-messages-query.dto';

describe('ListMessagesQueryDto', () => {
  async function messagesFor(input: Record<string, unknown>) {
    const dto = plainToInstance(ListMessagesQueryDto, input);
    const errors = await validate(dto);
    return errors.flatMap((error) => Object.keys(error.constraints ?? {}));
  }

  it('defaults pagination and sorting', () => {
    expect(plainToInstance(ListMessagesQueryDto, {})).toMatchObject({ page: 1, limit: 20, sortBy: 'createdAt', sortOrder: 'desc' });
  });

  it.each([
    [{ page: '0' }, 'min'],
    [{ limit: '101' }, 'max'],
    [{ source: 'UNKNOWN' }, 'isEnum'],
    [{ departmentId: 'not-a-uuid' }, 'isUuid'],
    [{ dateFrom: 'yesterday' }, 'isDateString'],
    [{ minConfidence: '1.2' }, 'max'],
    [{ maxConfidence: '-0.1' }, 'min'],
    [{ search: 'x'.repeat(201) }, 'maxLength'],
    [{ sortBy: 'sender' }, 'isIn'],
    [{ sortOrder: 'newest' }, 'isIn'],
    [{ view: 'arbitrary' }, 'isEnum'],
  ])('rejects invalid query input %#', async (input, expected) => {
    expect(await messagesFor(input as Record<string, unknown>)).toContain(expected);
  });
});
