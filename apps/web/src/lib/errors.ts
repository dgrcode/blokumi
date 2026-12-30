export const NOT_AUTHORIZED = new Error('Not authorized');

export class ErrorWithCode<
  T extends string | number = string | number,
> extends Error {
  code?: T;

  constructor(message?: string, options?: ErrorOptions & { code?: T }) {
    super(message, options);
    this.code = options?.code;
  }
}
