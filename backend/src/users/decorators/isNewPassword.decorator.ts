import { applyDecorators } from '@nestjs/common';
import { IsString, MinLength, registerDecorator } from 'class-validator';

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_BYTES = 72;

/** bcrypt ignores everything after 72 bytes, so longer passwords would be accepted when only the beginning matches. */
const MaxPasswordBytes = (): PropertyDecorator => (target, propertyName) => {
  registerDecorator({
    name: 'maxPasswordBytes',
    target: target.constructor,
    propertyName: propertyName as string,
    validator: {
      validate: (value: unknown) => typeof value === 'string' && Buffer.byteLength(value) <= MAX_PASSWORD_BYTES,
      defaultMessage: () => `$property must be shorter than or equal to ${MAX_PASSWORD_BYTES} bytes`,
    },
  });
};

/** Requirements for new passwords. Must not be used for login, as existing passwords may not meet them. */
export const IsNewPassword = () => applyDecorators(IsString(), MinLength(MIN_PASSWORD_LENGTH), MaxPasswordBytes());
