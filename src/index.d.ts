export interface IpsInput {
  /** Payee account, e.g. "160-123456-54" or 18 digits. */
  account: string;
  /** Payee name and address, up to 70 characters. */
  payee: string;
  /** Amount in RSD: number or text such as "12.500,50". */
  amount: string | number;
  /** Payment code (šifra plaćanja), three digits starting with 1 or 2. Default "221". */
  code?: string;
  /** Payment purpose, up to 35 characters. */
  purpose?: string;
  /** Payer name, up to 70 characters. */
  payer?: string;
  /** Reference model, e.g. "97" or "00". */
  model?: string;
  /** Reference number (poziv na broj). For model 97 it must include the control digits. */
  reference?: string;
}
export type IpsError = 'account' | 'payee' | 'amount' | 'code' | 'reference';
export function ipsBuild(input: IpsInput): { ok: boolean; errors: IpsError[]; text: string };
export function qrMatrix(text: string): boolean[][];
export function qrSvg(text: string, options?: { label?: string }): string;

export function normalizeAccount(account: string): string;
export function accountValid(account: string): boolean;
export function pibValid(pib: string): boolean;
export function model97Valid(reference: string): boolean;
export function model97Reference(rest: string): string | null;
export function parseAmount(value: string | number): number;
export function vatSplit(
  amount: string | number,
  rate?: number,
  mode?: 'net' | 'gross',
): { net: number; vat: number; gross: number; rate: number } | null;
export function toCyrillic(text: string): string;
export function toLatin(text: string): string;
