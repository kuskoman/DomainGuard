import { HttpService } from '@nestjs/axios';
import { Test, TestingModule } from '@nestjs/testing';
import { of, throwError } from 'rxjs';
import { CrtshService } from './crtsh.service';

describe(CrtshService.name, () => {
  let service: CrtshService;

  const httpServiceMock = { get: jest.fn() };
  const mockResponse = (data: unknown) => httpServiceMock.get.mockReturnValueOnce(of({ data }));

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [CrtshService, { provide: HttpService, useValue: httpServiceMock }],
    }).compile();

    service = module.get<CrtshService>(CrtshService);
  });

  describe('query', () => {
    it('should query crt.sh for json data', async () => {
      const items = [{ common_name: 'example.com', name_value: 'example.com' }];
      mockResponse(items);

      await expect(service.query('example.com')).resolves.toEqual(items);
      expect(httpServiceMock.get).toHaveBeenCalledWith('https://crt.sh/', {
        params: { q: 'example.com', output: 'json' },
      });
    });

    it.each([
      ['empty', null],
      ['not an array', '<html></html>'],
    ])('should throw an error when response is %s', async (_name, data) => {
      mockResponse(data);
      await expect(service.query('example.com')).rejects.toThrow('CRTSH: Exception while querying crt.sh');
    });

    it('should throw an error when request fails', async () => {
      httpServiceMock.get.mockReturnValueOnce(throwError(() => new Error('Bad gateway')));
      await expect(service.query('example.com')).rejects.toThrow('CRTSH: Exception while querying crt.sh');
    });
  });

  describe('getHostnames', () => {
    it('should return unique, valid hostnames', async () => {
      mockResponse([
        { common_name: 'example.com', name_value: 'example.com\nwww.example.com' },
        { common_name: 'www.example.com', name_value: 'www.example.com\n*.example.com' },
        { common_name: 'Not a hostname', name_value: 'ignored.example.com' },
      ]);

      await expect(service.getHostnames('example.com')).resolves.toEqual(['example.com', 'www.example.com']);
    });
  });
});
