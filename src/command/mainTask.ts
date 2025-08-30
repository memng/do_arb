import { Inject, Provide, Schedule } from '@midwayjs/decorator';
import { SyncPoolsService } from '../service/syncPools';
import { AavaSupplyService } from '../service/aavaSupply';
import { CoinPriceService } from '../service/coinPrice';
import { BlockchainMonitorService } from '../service/blockChainMonitor';

@Provide()
@Schedule({ cron: '0 0 0/24 * * *', type: 'worker', disable: true })
export class MyTask {
  @Inject()
  syncPoolService: SyncPoolsService;

  @Inject()
  logger;

  async exec() {
    this.logger.info('task_sync_pool_start');
    try {
      await this.syncPoolService.doProcess('op');
    } catch (error) {
      this.logger.info('task_sync_pool_error', error);
    }
    this.logger.info('task_sync_pool_end');
  }
}

@Provide()
@Schedule({ cron: '0 0/5 * * * *', type: 'worker', disable: true })
export class MyTask2 {
  @Inject()
  aaveSupplyService: AavaSupplyService;

  @Inject()
  logger;

  async exec() {
    this.logger.info('task_aave_supply_start');
    try {
      await this.aaveSupplyService.quote('op');
    } catch (error) {
      this.logger.info('task_aave_supply_error', error);
    }
    this.logger.info('task_aave_supply_end');
  }
}

@Provide()
@Schedule({ cron: '0 0/10 * * * *', type: 'worker', disable: true })
export class MyTask3 {
  @Inject()
  coinPriceService: CoinPriceService;

  @Inject()
  logger;

  async exec() {
    this.logger.info('task_coin_price_start');
    try {
      await this.coinPriceService.doProcess('op');
    } catch (error) {
      this.logger.info('task_coin_price_error', error);
    }
    this.logger.info('task_coin_price_end');
  }
}

@Provide()
@Schedule({ cron: '0 0 0/1 * * *', type: 'worker', disable: true })
export class MyTask4 {
  @Inject()
  blockChainMonitorService: BlockchainMonitorService;

  @Inject()
  logger;

  async exec() {
    this.logger.info('task_monitor_pool_event_start');
    try {
      //if (!this.blockChainMonitorService.isConnected()) {
      this.logger.info('WebSocket 未连接，尝试重新连接...');
      await this.blockChainMonitorService.connectWebSocket();
      //} else {
      //  this.logger.info('WebSocket 已连接，无需重新连接');
      // }
    } catch (err) {
      this.logger.error('task_monitor_pool_event_error', err);
    }
    this.logger.info('task_monitor_pool_event_end');
  }
}
