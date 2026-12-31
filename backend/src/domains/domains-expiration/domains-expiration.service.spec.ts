import { Test, TestingModule } from '@nestjs/testing';
import { DomainsExpirationService } from './domains-expiration.service';
import { RdapService } from '@src/lib/rdap/rdap.service';
import whois from 'whois-json';

jest.mock('whois-json');

describe(DomainsExpirationService.name, () => {
  let service: DomainsExpirationService;

  const rdapServiceMock = { getExpirationDate: jest.fn().mockResolvedValue(null) };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [DomainsExpirationService, { provide: RdapService, useValue: rdapServiceMock }],
    }).compile();

    service = module.get<DomainsExpirationService>(DomainsExpirationService);
  });

  describe('getExpirationMetadata', () => {
    const domain = 'example.com';

    it('should return expiration metadata when whois returns a single record', async () => {
      const expirationDate = new Date('2024-01-01T00:00:00.000Z');
      const whoisData = {
        registrarRegistrationExpirationDate: expirationDate.toISOString(),
      };

      (whois as jest.Mock).mockResolvedValueOnce(whoisData);

      const result = await service.getExpirationMetadata(domain);
      expect(result).toEqual({ expirationDate, renewalDate: null });
      expect(whois).toHaveBeenCalledWith(domain);
    });

    it('should return expiration metadata when whois returns an array', async () => {
      const expirationDate = new Date('2024-01-01T00:00:00.000Z');
      const whoisArray = [
        { data: { registrarRegistrationExpirationDate: expirationDate.toISOString() } },
        { data: { registrarRegistrationExpirationDate: new Date('2023-01-01T00:00:00.000Z') } },
      ];

      (whois as jest.Mock).mockResolvedValueOnce(whoisArray);

      const result = await service.getExpirationMetadata(domain);
      expect(result).toEqual({ expirationDate, renewalDate: null });
      expect(whois).toHaveBeenCalledWith(domain);
    });

    it('should return the renewal date of .pl domains, and not the date of the option', async () => {
      (whois as jest.Mock).mockResolvedValueOnce({
        renewalDate: '2025.12.31 13:00:00',
        optionExpirationDate: '2025.08.20 19:44:39',
      });

      const expirationDate = new Date('2025-12-31T13:00:00.000Z');
      const result = await service.getExpirationMetadata(domain);
      expect(result).toEqual({ expirationDate, renewalDate: expirationDate });
    });

    it('should return null when expiration date is missing', async () => {
      const whoisData = {
        registrarRegistrationExpirationDate: null,
      };

      (whois as jest.Mock).mockResolvedValueOnce(whoisData);

      const result = await service.getExpirationMetadata(domain);
      expect(result).toEqual({ expirationDate: null, renewalDate: null });
      expect(whois).toHaveBeenCalledWith(domain);
    });

    it('should throw an error when whois lookup fails', async () => {
      const errorMessage = 'Whois lookup failed';
      (whois as jest.Mock).mockRejectedValueOnce(new Error(errorMessage));

      await expect(service.getExpirationMetadata(domain)).rejects.toThrow(errorMessage);
      expect(whois).toHaveBeenCalledWith(domain);
    });

    it('should return null when whois returns null', async () => {
      (whois as jest.Mock).mockResolvedValueOnce(null);

      const result = await service.getExpirationMetadata(domain);
      expect(result).toBeNull();
      expect(whois).toHaveBeenCalledWith(domain);
    });
  });

  it('should prefer the date from RDAP', async () => {
    const expirationDate = new Date('2030-01-01T00:00:00.000Z');
    (whois as jest.Mock).mockClear();
    rdapServiceMock.getExpirationDate.mockResolvedValueOnce(expirationDate);
    await expect(service.getExpirationMetadata('example.com')).resolves.toEqual({ expirationDate, renewalDate: null });
    expect(whois).not.toHaveBeenCalled();
  });

  it('should ask registries about the registered domain', async () => {
    (whois as jest.Mock).mockResolvedValueOnce({ expiryDate: '2030-01-01' });
    await service.getExpirationMetadata('www.example.co.uk');
    expect(rdapServiceMock.getExpirationDate).toHaveBeenLastCalledWith('example.co.uk');
    expect(whois).toHaveBeenLastCalledWith('example.co.uk');
  });

  it.each([
    Object.assign(new Error('getaddrinfo ENOTFOUND whois.registry.in'), { code: 'ENOTFOUND' }),
    new Error('lookup: no whois server is known for this kind of object'),
  ])('should ask IANA about the current whois server after "%s"', async (error) => {
    (whois as jest.Mock).mockRejectedValueOnce(error).mockResolvedValueOnce({ registryExpiryDate: '2030-01-01' });
    await expect(service.getExpirationMetadata('example.in')).resolves.toEqual({
      expirationDate: new Date('2030-01-01'),
      renewalDate: null,
    });
    expect(whois).toHaveBeenLastCalledWith('example.in', { server: 'whois.iana.org' });
  });
});
