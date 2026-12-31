/** A full Indian mobile or landline number: ten digits, nothing else. */
export const isPhone = (value: string) => /^\d{10}$/.test(value);
