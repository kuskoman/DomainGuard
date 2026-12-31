import { promises as dns } from 'dns';
import { DomainsOwnershipService } from './domains-ownership.service';

describe(DomainsOwnershipService.name, () => {
  const service = new DomainsOwnershipService();
  const resolveTxt = jest.spyOn(dns, 'resolveTxt');

  it('should find the token among other records', async () => {
    resolveTxt.mockResolvedValueOnce([['other'], ['tok', 'en']]);
    await expect(service.hasVerificationRecord('example.com', 'token')).resolves.toBe(true);
    expect(resolveTxt).toHaveBeenCalledWith('_domainguard.example.com');
  });

  it('should reject other values', async () => {
    resolveTxt.mockResolvedValueOnce([['token2'], ['']]);
    await expect(service.hasVerificationRecord('example.com', 'token')).resolves.toBe(false);
  });

  it.each(['ENOTFOUND', 'ESERVFAIL'])('should return false when DNS returns %s', async (code) => {
    resolveTxt.mockRejectedValueOnce(Object.assign(new Error(code), { code }));
    await expect(service.hasVerificationRecord('example.com', 'token')).resolves.toBe(false);
  });
});
