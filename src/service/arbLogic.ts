import { Inject, Provide, App, Scope, ScopeEnum } from '@midwayjs/decorator';
import TokenList from '../data/TokenList.json';
import { Token } from '@uniswap/sdk-core';
import { ethers } from 'ethers';
import { ILogger } from '@midwayjs/logger';
import { DoArbService } from './doArb';

import { InjectEntityModel } from '@midwayjs/orm';
import { Repository } from 'typeorm';
import { PoolMonitor } from '../entity/pool_monitor';
import { PoolSwapEvent } from '../entity/pool_swap_event';
import { AaveSupply } from '../entity/aave_supply';
import { CoinPrice } from '../entity/coin_price';
import { TickMath, SqrtPriceMath } from '@uniswap/v3-sdk';
import JSBI from 'jsbi';

// 定义主接口
interface IMainParams {
  netname: string;
  pool_id: number;
  sqrtPriceX96: string;
  liquidity: string;
  tick: number;
}

@Provide()
@Scope(ScopeEnum.Singleton)
export class ArbLogicService {
  // @Inject()
  // logger: ILogger;

  @Inject()
  doArbService: DoArbService;

  @InjectEntityModel(PoolMonitor)
  poolMonitorModel: Repository<PoolMonitor>;

  @InjectEntityModel(PoolSwapEvent)
  poolSwapEventModel: Repository<PoolSwapEvent>;

  @InjectEntityModel(AaveSupply)
  aaveSupplyModel: Repository<AaveSupply>;

  @InjectEntityModel(CoinPrice)
  coinPriceModel: Repository<CoinPrice>;

  private logger: ILogger;

  public netConfig;
  public minProfitUsd = 2;
  public aaveFloashLoanPremiumTotal = 0;

  constructor(@App() private app) {}

  initParams(params: IMainParams) {
    this.logger = this.app.getLogger();
    const netConfig = this.app.config.net;
    const foundItem = netConfig.find(item => item.net_name === params.netname);
    if (!foundItem) {
      throw new Error('lack net config');
    }
    this.netConfig = foundItem;
  }

  genToken(rawTokenA, rawTokenB) {
    const chainId = this.netConfig.id;
    const { decimals: decimalsA, symbol: symbolA, name: nameA } = rawTokenA;
    const { decimals: decimalsB, symbol: symbolB, name: nameB } = rawTokenB;
    const foundTokenA = TokenList.tokens.find(ele => ele.chainId === chainId && ele.symbol === symbolA && ele.decimals === Number(decimalsA));
    const tokenA = new Token(chainId, foundTokenA.address, Number(decimalsA), symbolA, nameA);

    const foundTokenB = TokenList.tokens.find(ele => ele.chainId === chainId && ele.symbol === symbolB && ele.decimals === Number(decimalsB));
    const tokenB = new Token(chainId, foundTokenB.address, Number(decimalsB), symbolB, nameB);
    return { tokenA, tokenB };
  }

  cacProfitToken0(uniPriceInfo, sushiPriceInfo) {
    //先在uniswap上完成兑换，然后在sushi上完成兑换，用Token0兑换Token1，然后用Token1兑换Token0，计算利润
    const upTick = Math.ceil(uniPriceInfo.currentTick / uniPriceInfo.tickSpacing) * uniPriceInfo.tickSpacing;
    const upSqrtPriceX96 = TickMath.getSqrtRatioAtTick(upTick);
    const token0Amount = SqrtPriceMath.getAmount0Delta(
      JSBI.BigInt(ethers.BigNumber.from(uniPriceInfo.currentSqrtPriceX96)),
      JSBI.BigInt(upSqrtPriceX96),
      JSBI.BigInt(ethers.BigNumber.from(uniPriceInfo.liquidity)),
      false
    );
    this.logger.info('up_parms_0 %j', {
      upTick: upTick.toString(),
      upSqrtPriceX96: upSqrtPriceX96.toString(),
      token0Amount: token0Amount.toString(),
    });

    const downTick = Math.floor(sushiPriceInfo.currentTick / sushiPriceInfo.tickSpacing) * sushiPriceInfo.tickSpacing;
    const downSqrtPriceX96 = TickMath.getSqrtRatioAtTick(downTick);
    const minToken0Out = SqrtPriceMath.getAmount0Delta(
      JSBI.BigInt(downSqrtPriceX96),
      JSBI.BigInt(ethers.BigNumber.from(sushiPriceInfo.currentSqrtPriceX96)),
      JSBI.BigInt(ethers.BigNumber.from(sushiPriceInfo.liquidity)),
      false
    );

    this.logger.info('down_parms_0 %j', {
      downTick: downTick.toString(),
      downSqrtPriceX96: downSqrtPriceX96.toString(),
      token0Amount: minToken0Out.toString(),
    });

    const minAmount = JSBI.lessThan(token0Amount, minToken0Out) ? token0Amount : minToken0Out;

    this.logger.info('minAmount_0 %j', minAmount.toString());
    // feeTier 是 3000（即 0.3%）
    const UNI_FEE_TIER = JSBI.BigInt(uniPriceInfo.feeTier);
    const FEE_DENOMINATOR = JSBI.BigInt(1_000_000); // 10^6

    // 计算扣除手续费后的 token0 数量
    const feeAmount = JSBI.divide(JSBI.multiply(minAmount, UNI_FEE_TIER), FEE_DENOMINATOR);
    const token0AfterFee = JSBI.subtract(minAmount, feeAmount);
    this.logger.info('token1AfterFee_0 %j', token0AfterFee.toString());
    // 计算兑换 `amount` 后的价格
    const sqrtPriceNextX96 = SqrtPriceMath.getNextSqrtPriceFromInput(
      JSBI.BigInt(ethers.BigNumber.from(uniPriceInfo.currentSqrtPriceX96)),
      JSBI.BigInt(ethers.BigNumber.from(uniPriceInfo.liquidity)),
      token0AfterFee,
      true
    );
    // 计算 `token1Received`
    const token1Received = SqrtPriceMath.getAmount1Delta(
      JSBI.BigInt(ethers.BigNumber.from(uniPriceInfo.currentSqrtPriceX96)),
      JSBI.BigInt(sqrtPriceNextX96),
      JSBI.BigInt(ethers.BigNumber.from(uniPriceInfo.liquidity)),
      false
    );

    this.logger.info('step1_0%j', {
      sqrtPriceNextX96: sqrtPriceNextX96.toString(),
      token1Received: token1Received.toString(),
    });

    // 计算扣除手续费后的 token1 数量
    // feeTier 是 3000（即 0.3%）
    const SUSHI_FEE_TIER = JSBI.BigInt(sushiPriceInfo.feeTier);
    const feeAmountStep2 = JSBI.divide(JSBI.multiply(token1Received, SUSHI_FEE_TIER), FEE_DENOMINATOR);
    const token1AfterFee = JSBI.subtract(token1Received, feeAmountStep2);
    this.logger.info('token1AfterFee_0 %j', token1AfterFee.toString());
    // 计算兑换 `amount` 后的价格
    const sqrtPriceNextX96Step2 = SqrtPriceMath.getNextSqrtPriceFromInput(
      JSBI.BigInt(ethers.BigNumber.from(sushiPriceInfo.currentSqrtPriceX96)),
      JSBI.BigInt(ethers.BigNumber.from(sushiPriceInfo.liquidity)),
      token1AfterFee,
      false
    );
    // 计算 `token1Received`
    const token0Received = SqrtPriceMath.getAmount0Delta(
      JSBI.BigInt(sqrtPriceNextX96Step2),
      JSBI.BigInt(ethers.BigNumber.from(sushiPriceInfo.currentSqrtPriceX96)),
      JSBI.BigInt(ethers.BigNumber.from(sushiPriceInfo.liquidity)),
      false
    );

    this.logger.info('step2_0 %j', {
      sqrtPriceNextX96Step2: sqrtPriceNextX96Step2.toString(),
      token0Received: token0Received.toString(),
    });
    const aavaFeeTemp = JSBI.multiply(minAmount, JSBI.BigInt(this.aaveFloashLoanPremiumTotal));
    const aavaFee = JSBI.divide(aavaFeeTemp, JSBI.BigInt(10000));
    const profit = JSBI.subtract(JSBI.subtract(token0Received, minAmount), aavaFee);

    return { minAmount, step1OutLimit: token0Received, profit };
  }

  cacProfitToken1(uniPriceInfo, sushiPriceInfo) {
    //先在uniswap上完成兑换，然后在sushi上完成兑换，用Token1兑换Token0，然后用Token0兑换Token1，计算利润
    const downTick = Math.floor(uniPriceInfo.currentTick / uniPriceInfo.tickSpacing) * uniPriceInfo.tickSpacing;
    const downSqrtPriceX96 = TickMath.getSqrtRatioAtTick(downTick);
    const minToken1Out = SqrtPriceMath.getAmount1Delta(
      JSBI.BigInt(downSqrtPriceX96),
      JSBI.BigInt(ethers.BigNumber.from(uniPriceInfo.currentSqrtPriceX96)),
      JSBI.BigInt(ethers.BigNumber.from(uniPriceInfo.liquidity)),
      false
    );
    this.logger.info('down_parms %j', {
      downTick: downTick.toString(),
      downSqrtPriceX96: downSqrtPriceX96.toString(),
      minToken1Out: minToken1Out.toString(),
    });
    const upTick = Math.ceil(sushiPriceInfo.currentTick / sushiPriceInfo.tickSpacing) * sushiPriceInfo.tickSpacing;
    const upSqrtPriceX96 = TickMath.getSqrtRatioAtTick(upTick);
    const token1Amount = SqrtPriceMath.getAmount1Delta(
      JSBI.BigInt(ethers.BigNumber.from(sushiPriceInfo.currentSqrtPriceX96)),
      JSBI.BigInt(upSqrtPriceX96),
      JSBI.BigInt(ethers.BigNumber.from(sushiPriceInfo.liquidity)),
      false
    );
    this.logger.info('up_parms %j', {
      upTick: upTick.toString(),
      upSqrtPriceX96: downSqrtPriceX96.toString(),
      token1Amount: minToken1Out.toString(),
    });
    const minAmount = JSBI.lessThan(token1Amount, minToken1Out) ? token1Amount : minToken1Out;

    this.logger.info('minAmount %j', minAmount.toString());
    // feeTier 是 3000（即 0.3%）
    const UNI_FEE_TIER = JSBI.BigInt(uniPriceInfo.feeTier);
    const FEE_DENOMINATOR = JSBI.BigInt(1_000_000); // 10^6

    // 计算扣除手续费后的 token0 数量
    const feeAmount = JSBI.divide(JSBI.multiply(minAmount, UNI_FEE_TIER), FEE_DENOMINATOR);
    const token1AfterFee = JSBI.subtract(minAmount, feeAmount);

    this.logger.info('token1AfterFee %j', token1AfterFee.toString());
    // 计算兑换 `amount` 后的价格
    const sqrtPriceNextX96 = SqrtPriceMath.getNextSqrtPriceFromInput(
      JSBI.BigInt(ethers.BigNumber.from(uniPriceInfo.currentSqrtPriceX96)),
      JSBI.BigInt(ethers.BigNumber.from(uniPriceInfo.liquidity)),
      token1AfterFee,
      false
    );
    // 计算 `token1Received`
    const token0Received = SqrtPriceMath.getAmount0Delta(
      JSBI.BigInt(sqrtPriceNextX96),
      JSBI.BigInt(ethers.BigNumber.from(uniPriceInfo.currentSqrtPriceX96)),
      JSBI.BigInt(ethers.BigNumber.from(uniPriceInfo.liquidity)),
      false
    );
    this.logger.info('step1 %j', {
      sqrtPriceNextX96: sqrtPriceNextX96.toString(),
      token0Received: token0Received.toString(),
    });
    // 计算扣除手续费后的 token1 数量
    // feeTier 是 3000（即 0.3%）
    const SUSHI_FEE_TIER = JSBI.BigInt(sushiPriceInfo.feeTier);
    const feeAmountStep2 = JSBI.divide(JSBI.multiply(token0Received, SUSHI_FEE_TIER), FEE_DENOMINATOR);
    const token0AfterFee = JSBI.subtract(token0Received, feeAmountStep2);
    this.logger.info('token0AfterFee %j', token0AfterFee.toString());
    // 计算兑换 `amount` 后的价格
    const sqrtPriceNextX96Step2 = SqrtPriceMath.getNextSqrtPriceFromInput(
      JSBI.BigInt(ethers.BigNumber.from(sushiPriceInfo.currentSqrtPriceX96)),
      JSBI.BigInt(ethers.BigNumber.from(sushiPriceInfo.liquidity)),
      token0AfterFee,
      true
    );
    // 计算 `token1Received`
    const token1Received = SqrtPriceMath.getAmount1Delta(
      JSBI.BigInt(ethers.BigNumber.from(sushiPriceInfo.currentSqrtPriceX96)),
      JSBI.BigInt(sqrtPriceNextX96Step2),
      JSBI.BigInt(ethers.BigNumber.from(sushiPriceInfo.liquidity)),
      false
    );
    this.logger.info('step2 %j', {
      sqrtPriceNextX96Step2: sqrtPriceNextX96Step2.toString(),
      token1Received: token1Received.toString(),
    });
    const aavaFeeTemp = JSBI.multiply(minAmount, JSBI.BigInt(this.aaveFloashLoanPremiumTotal));
    const aavaFee = JSBI.divide(aavaFeeTemp, JSBI.BigInt(10000));
    const profit = JSBI.subtract(JSBI.subtract(token1Received, minAmount), aavaFee);

    return { minAmount, step1OutLimit: token1Received, profit };
  }

  async doProcess(params: IMainParams) {
    this.initParams(params);
    try {
      //1.查出池子对应的sushi池子信息
      //查出token信息
      const poolInfo = await this.poolMonitorModel.createQueryBuilder().where('id = :poolId', { poolId: params.pool_id }).getOne();
      //查询sushi池子信息
      const sushiInfo = await this.poolMonitorModel
        .createQueryBuilder()
        .where('JSON_EXTRACT(token0, "$.id") = :id0 AND JSON_EXTRACT(token1, "$.id") = :id1 ', { id0: poolInfo.token0.id, id1: poolInfo.token1.id })
        .andWhere('chain_name_id = :chainNameId', { chainNameId: this.netConfig.net_name_id })
        .andWhere('belong_to = :belongTo', { belongTo: 'sushiV3' })
        .getOne();
      if (!sushiInfo) {
        return;
      }
      //查询sushi价格事件信息
      const sushiPriceEvent = await this.poolSwapEventModel
        .createQueryBuilder()
        .where('pool_id = :poolId', { poolId: sushiInfo.id })
        .orderBy('update_time', 'DESC')
        .limit(1)
        .getOne();
      if (!sushiPriceEvent) {
        return;
      }
      const tickSpacingConfig = this.app.config.tickSpace;
      const uniTickSpace = tickSpacingConfig.find(item => item.feeTier === poolInfo.feeTier);
      if (!uniTickSpace) {
        return;
      }
      const sushiTickSpace = tickSpacingConfig.find(item => item.feeTier === sushiInfo.feeTier);
      if (!sushiTickSpace) {
        return;
      }
      //2.计算利润
      const uniPriceInfo = {
        currentSqrtPriceX96: params.sqrtPriceX96,
        liquidity: params.liquidity,
        currentTick: params.tick,
        feeTier: poolInfo.feeTier,
        tickSpacing: uniTickSpace.tickSpace,
      };
      const sushiPriceInfo = {
        currentSqrtPriceX96: sushiPriceEvent.sqrtPriceX96,
        liquidity: sushiPriceEvent.liquidity,
        currentTick: sushiPriceEvent.tick,
        feeTier: sushiInfo.feeTier,
        tickSpacing: sushiTickSpace.tickSpace,
      };
      this.app.logger.info('cacProfit_params uni: %j, sushi: %j', uniPriceInfo, sushiPriceInfo);
      const { minAmount, step1OutLimit, profit } = this.cacProfitToken0(uniPriceInfo, sushiPriceInfo);
      const { tokenA, tokenB } = this.genToken(poolInfo.token0, poolInfo.token1);
      const JSBIZero = JSBI.BigInt(0);
      this.logger.info(
        `poolId:${params.pool_id}, minAmount:${minAmount.toString()}, step1OutLimit:${step1OutLimit.toString()}, profit:${profit.toString()}
        `
      );
      if (JSBI.greaterThan(profit, JSBIZero)) {
        const aaveSupplyToken0 = await this.aaveSupplyModel
          .createQueryBuilder()
          .where('net_name_id = :netNameId', { netNameId: this.netConfig.net_name_id })
          .andWhere('underlyingAsset = :underlyingAsset', { underlyingAsset: tokenA.address.toLowerCase() })
          .orderBy('update_time', 'DESC')
          .limit(1)
          .getOne();
        const aaveSupplyJSBI = JSBI.BigInt(ethers.BigNumber.from(aaveSupplyToken0.availableLiquidity));
        const coinPriceToken0 = await this.coinPriceModel
          .createQueryBuilder()
          .where('net_name_id = :netNameId', { netNameId: this.netConfig.net_name_id })
          .andWhere('address = :address', { address: tokenA.address.toLowerCase() })
          .orderBy('update_time', 'DESC')
          .limit(1)
          .getOne();
        const JSBIMinProfitToken0 = JSBI.BigInt(Math.floor((this.minProfitUsd * 10 ** tokenA.decimals) / parseFloat(coinPriceToken0.price)));
        const prifitUnit = ethers.utils.formatUnits(profit.toString(), tokenA.decimals);
        this.logger.info(
          `poolId:${params.pool_id}, minAmount:${minAmount.toString()}, step1OutLimit:${step1OutLimit.toString()}, profit:${profit.toString()}
           token_symbol: ${tokenA.symbol} 
          token_price: ${coinPriceToken0.price}
          profit_USD: ${parseFloat(prifitUnit) / parseFloat(coinPriceToken0.price)}`
        );
        if (JSBI.greaterThan(aaveSupplyJSBI, minAmount) && JSBI.greaterThan(profit, JSBIMinProfitToken0)) {
          this.logger.info('profit:', ethers.utils.formatUnits(profit.toString(), tokenA.decimals), 'token0:', tokenA.symbol);
          this.logger.info('step1OutLimit:', step1OutLimit.toString());
          await this.doArbService.exec(this.netConfig.net_name, {
            token0Address: tokenA.address,
            token1Address: tokenB.address,
            amount: ethers.BigNumber.from(minAmount.toString()),
            firstAmountOutMin: ethers.BigNumber.from(step1OutLimit.toString()),
            fee0: poolInfo.feeTier,
            fee1: sushiInfo.feeTier,
          });
        }
      }

      const { minAmount: minAmount2, step1OutLimit: step1OutLimit2, profit: profit2 } = this.cacProfitToken1(uniPriceInfo, sushiPriceInfo);
      this.logger.info(
        `poolId1:${params.pool_id}, minAmount1:${minAmount2.toString()}, step1OutLimit1:${step1OutLimit2.toString()}, profit1:${profit2.toString()}
        `
      );
      if (JSBI.greaterThan(profit2, JSBIZero)) {
        const aaveSupplyToken1 = await this.aaveSupplyModel
          .createQueryBuilder()
          .where('net_name_id = :netNameId', { netNameId: this.netConfig.net_name_id })
          .andWhere('underlyingAsset = :underlyingAsset', { underlyingAsset: tokenB.address.toLowerCase() })
          .orderBy('update_time', 'DESC')
          .limit(1)
          .getOne();
        const aaveSupplyJSBI = JSBI.BigInt(ethers.BigNumber.from(aaveSupplyToken1.availableLiquidity));
        const coinPriceToken1 = await this.coinPriceModel
          .createQueryBuilder()
          .where('net_name_id = :netNameId', { netNameId: this.netConfig.net_name_id })
          .andWhere('address = :address', { address: tokenB.address.toLowerCase() })
          .orderBy('update_time', 'DESC')
          .limit(1)
          .getOne();
        const JSBIMinProfitToken1 = JSBI.BigInt(Math.floor((this.minProfitUsd * 10 ** tokenB.decimals) / parseFloat(coinPriceToken1.price)));
        const profitUnit = ethers.utils.formatUnits(profit2.toString());
        this.logger.info(
          `poolId1:${params.pool_id}, minAmount1:${minAmount2.toString()}, step1OutLimit1:${step1OutLimit2.toString()}, profit1:${profit2.toString()}
          token_symbol: ${tokenB.symbol} 
          token_price: ${coinPriceToken1.price}
          profit1_USD: ${parseFloat(profitUnit) / parseFloat(coinPriceToken1.price)}`
        );
        if (JSBI.greaterThan(aaveSupplyJSBI, minAmount2) && JSBI.greaterThan(profit2, JSBIMinProfitToken1)) {
          this.logger.info('profit:', ethers.utils.formatUnits(profit2.toString(), tokenB.decimals), 'token1:', tokenB.symbol);
          this.logger.info('step1OutLimit:', step1OutLimit2.toString());
          await this.doArbService.exec(this.netConfig.net_name, {
            token0Address: tokenB.address,
            token1Address: tokenA.address,
            amount: ethers.BigNumber.from(minAmount2.toString()),
            firstAmountOutMin: ethers.BigNumber.from(step1OutLimit2.toString()),
            fee0: poolInfo.feeTier,
            fee1: sushiInfo.feeTier,
          });
        }
      }
    } catch (error) {
      console.log(error);
    }
  }
}
