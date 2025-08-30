import { App, Configuration, Inject } from '@midwayjs/decorator';
import { ILifeCycle } from '@midwayjs/core';
import { Application } from 'egg';
import { join } from 'path';
import * as task from '@midwayjs/task';
import * as orm from '@midwayjs/orm';
import { BlockchainMonitorService } from './service/blockChainMonitor';

@Configuration({
  importConfigs: [join(__dirname, './config')],
  imports: [task, orm],
  conflictCheck: true,
})
export class ContainerLifeCycle implements ILifeCycle {
  @App()
  app: Application;

  @Inject()
  blockChainMonitorService: BlockchainMonitorService;

  async onReady() {
    try {
      //await this.blockChainMonitorService.connectWebSocket();
    } catch (err) {
      console.log(err);
      //this.logger.error('task_monitor_pool_event_error', err);
    }
  }
}
