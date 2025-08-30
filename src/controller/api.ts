import { Inject, Controller, Post, Provide, Query, Get } from '@midwayjs/decorator';
import { Context } from 'egg';
import { IGetUserResponse } from '../interface';
import { UserService } from '../service/user';
import { DoArbService } from '../service/doArb';
import { SyncPoolsService } from '../service/syncPools';
import { AavaSupplyService } from '../service/aavaSupply';
import { CoinPriceService } from '../service/coinPrice';
import { ScanService } from '../service/scan';
import { ScanOtherService } from '../service/scanOther';

@Provide()
@Controller('/api')
export class APIController {
  @Inject()
  ctx: Context;

  @Inject()
  userService: UserService;

  // @Inject()
  // qlService: MainLogicService;

  @Inject()
  doArbService: DoArbService;

  @Inject()
  syncPoolService: SyncPoolsService;

  @Inject()
  aavaSupplyService: AavaSupplyService;

  @Inject()
  coinPriceService: CoinPriceService;

  @Inject()
  scanService: ScanService;

  @Inject()
  scanOtherService: ScanOtherService;

  @Post('/get_user')
  async getUser(@Query() uid: string): Promise<IGetUserResponse> {
    const user = await this.userService.getUser({ uid });
    return { success: true, message: 'OK', data: user };
  }

  @Get('/list_test')
  async list_test(@Query() net_name: string) {
    // const list = await this.qlService.doProcess(net_name);
    // return { success: true, message: 'OK', data: list };
  }

  @Get('/arb_test')
  async arb_test(@Query() net_name: string) {
    // net_name = 'sepolia';
    // const params = {
    //   token0Address: '0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984',
    //   token1Address: '0xe90a57A45F1Eae578F5aec8eed5bA8Fc6F55eF65',
    //   amount: BigInt(20000000),
    //   firstAmountOutMin: BigInt(255555),
    //   fee0: 500,
    //   fee1: 500,
    // };
    // const list = await this.doArbService.exec(net_name, params);
    // return { success: true, message: 'OK', data: list };
  }

  @Get('/sync_pool_test')
  async sync_pool_test() {
    await this.syncPoolService.doProcess('op');
    return { success: true, message: 'OK' };
  }

  @Get('/aava_supply_test')
  async aava_supply_test() {
    await this.aavaSupplyService.quote('op');
    return { success: true, message: 'OK' };
  }

  @Get('/aava_total_test')
  async aava_total_test() {
    await this.aavaSupplyService.getFlashLoanPremiumTotal('op');
    return { success: true, message: 'OK' };
  }

  @Get('/coin_price_test')
  async coin_price_test() {
    await this.coinPriceService.doProcess('op');
    return { success: true, message: 'OK' };
  }

  @Get('/scan_test')
  async scan_test() {
    await this.scanService.doProcess('op');
    return { success: true, message: 'OK' };
  }

  @Get('/scan_test_other')
  async scan_test_other() {
    await this.scanOtherService.doProcess('op');
    return { success: true, message: 'OK' };
  }
}
