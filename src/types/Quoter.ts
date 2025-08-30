// src/types/Quoter.ts
export interface IQuoter {
  quoteExactInputSingle(
    token0: string,
    token1: string,
    fee: number,
    amountIn: string,
    sqrtPriceLimitX96: number
  ): Promise<number>;
}
