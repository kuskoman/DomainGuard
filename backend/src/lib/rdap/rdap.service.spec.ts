import { HttpService } from '@nestjs/axios';
import { Test, TestingModule } from '@nestjs/testing';
import { of, throwError } from 'rxjs';
import { RdapService } from './rdap.service';

describe(RdapService.name, () => {
  let service: RdapService;

  const bootstrap = {
    services: [
      [
        ['com', 'net'],
        ['http://rdap.example/', 'https://rdap.example/v1/'],
      ],
      [['xyz'], ['http://insecure.example/']],
    ],
  };
  const httpServiceMock = { get: jest.fn() };

  beforeEach(async () => {
    jest.resetAllMocks();
    httpServiceMock.get.mockReturnValueOnce(of({ data: bootstrap }));

    const module: TestingModule = await Test.createTestingModule({
      providers: [RdapService, { provide: HttpService, useValue: httpServiceMock }],
    }).compile();

    service = module.get<RdapService>(RdapService);
  });

  it('should return the expiration date and remember servers', async () => {
    const events = [
      { eventAction: 'registration', eventDate: '2000-01-01T00:00:00Z' },
      { eventAction: 'expiration', eventDate: '2030-01-01T00:00:00Z' },
    ];
    httpServiceMock.get.mockReturnValue(of({ data: { events } }));

    await expect(service.getExpirationDate('example.com')).resolves.toEqual(new Date('2030-01-01T00:00:00Z'));
    await service.getExpirationDate('example.net');
    expect(httpServiceMock.get.mock.calls.map(([url]) => url)).toEqual([
      'https://data.iana.org/rdap/dns.json',
      'https://rdap.example/v1/domain/example.com',
      'https://rdap.example/v1/domain/example.net',
    ]);
  });

  it.each(['example.pl', 'example.xyz'])('should return null when there is no secure server for %s', async (domain) => {
    await expect(service.getExpirationDate(domain)).resolves.toBeNull();
    expect(httpServiceMock.get).toHaveBeenCalledTimes(1);
  });

  it('should return null when the date is missing or the server fails', async () => {
    httpServiceMock.get.mockReturnValueOnce(of({ data: {} }));
    await expect(service.getExpirationDate('example.com')).resolves.toBeNull();
    httpServiceMock.get.mockReturnValueOnce(throwError(() => new Error('404')));
    await expect(service.getExpirationDate('example.com')).resolves.toBeNull();
  });
});
