import { Provide, App, Scope, ScopeEnum, Inject } from '@midwayjs/decorator';
import { ethers } from 'ethers';
import SwapABI from '../data/IUniswapV3Pool.json';
import { PoolMonitor } from '../entity/pool_monitor';
import { InjectEntityModel } from '@midwayjs/orm';
import { Repository } from 'typeorm';
import dayjs from 'dayjs';
import { PoolSwapEvent } from '../entity/pool_swap_event';
import { ArbLogicService } from './arbLogic';

@Provide()
@Scope(ScopeEnum.Singleton)
export class BlockchainMonitorService {
  @InjectEntityModel(PoolMonitor)
  poolMonitorModel: Repository<PoolMonitor>;

  @InjectEntityModel(PoolSwapEvent)
  poolSwapEventModel: Repository<PoolSwapEvent>;

  @Inject()
  arbLogicService: ArbLogicService;

  private monitoredPools: PoolMonitor[] = []; // 存储监听的池子列表
  private provider: ethers.providers.WebSocketProvider;
  private contracts: { [address: string]: ethers.Contract } = {}; // 存储合约实例
  private listeners: { [address: string]: () => void } = {}; // 存储监听的清理函数
  //private static instance: BlockchainMonitorService;
  private netname = 'op';
  private netConfig;
  //private id = 0;
  private isManualClose = false;
  private connected = false;
  private logger;
  private heartbeatInterval: NodeJS.Timeout = null;
  private isUpdating = false;
  private currentProviderId = 0;

  constructor(@App() private app) {
    this.logger = this.app.getLogger();
    const netConfig = this.app.config.net;
    const foundItem = netConfig.find(item => item.net_name === this.netname);
    if (!foundItem) {
      throw new Error('lack net config');
    }
    this.netConfig = foundItem;
    //this.connectWebSocket();
    //this.provider = new ethers.providers.WebSocketProvider(this.netConfig.websocket_url);
  }

  private startHeartbeat() {
    if (this.heartbeatInterval) {
      this.logger.info('[心跳] 清除心跳检测');
      clearInterval(this.heartbeatInterval);
    }
    this.logger.info('[心跳] 启动心跳检测');
    this.heartbeatInterval = setInterval(async () => {
      try {
        const blockNumber = await this.provider.getBlockNumber();
        this.logger.info('[心跳] 当前区块:', blockNumber);
      } catch (err) {
        this.logger.info('[心跳] 获取区块失败，可能断链，准备重连...');
        this.connectWebSocket(); // 可根据你的逻辑选择是否直接重连
      }
    }, 120000); // 每 120 秒检测一次
  }

  async connectWebSocket() {
    const thisProviderId = ++this.currentProviderId;
    this.logger.info('provider_id %j', thisProviderId);
    if (this.provider) {
      this.logger.info('old provider exist %j', this.provider._websocket._readyState);
      this.isManualClose = true;
      await this.removeLister();
      try {
        //this.provider.destroy();
        const ws = this.provider._websocket;
        if (ws && ws.readyState === 1) {
          this.logger.info('正在关闭 websocket，当前状态: open');
          ws.terminate?.(); // 强制关闭（ws >= v7）
          ws.close(); // 优雅关闭
        }

        // 等待关闭完成（保险）
        await new Promise(resolve => setTimeout(resolve, 8 * 60 * 1000));

        if (this.heartbeatInterval) {
          clearInterval(this.heartbeatInterval); //
          this.heartbeatInterval = null;
        }
      } catch (e) {
        this.logger.info('销毁 provider 出错', e);
      }
    }
    this.logger.info('尝试连接 WebSocket:', this.netConfig.websocket_url);

    const hour = new Date().getHours();
    if (hour >= 0 && hour < 12) {
      this.logger.info('使用早上节点');
      this.provider = new ethers.providers.WebSocketProvider(this.netConfig.websocket_url);
    } else {
      this.logger.info('使用下午节点');
      this.provider = new ethers.providers.WebSocketProvider(this.netConfig.websocket_url2);
    }
    this.provider._websocket.on('open', async () => {
      this.connected = true;
      this.logger.info('WebSocket 连接成功');
      if (thisProviderId !== this.currentProviderId) {
        this.logger.info(`忽略旧连接的监听更新：id=${thisProviderId}`);
        return;
      }
      await this.updateMonitorList(thisProviderId);
      this.startHeartbeat();
    });
    this.provider._websocket.on('close', (code: number) => {
      this.connected = false;
      this.logger.info(`WebSocket 连接关闭，错误码: ${code}`);
      this.logger.info('尝试重新连接... ');
      if (!this.isManualClose && code !== 1000) {
        setTimeout(() => this.connectWebSocket(), 3000); // 3 秒后重连
      }
    });
    this.provider._websocket.on('error', (error: any) => {
      this.logger.info('WebSocket 连接错误:', error);
      this.logger.info('尝试重新连接...');
      this.provider._websocket.close(); // 关闭 WebSocket，触发 close 事件
    });
  }

  public isConnected() {
    return this.connected;
  }

  async removeLister() {
    await this.stopListening();
    await this.provider.removeAllListeners(); // 清除旧的监听器，防止重复绑定
  }

  async startListening() {
    this.logger.info('开始监听池子:', this.monitoredPools.length);

    // 遍历池子列表，监听每个池子的 Swap 事件
    for (const pool of this.monitoredPools) {
      const poolAddress = pool.address;
      //POOL_ABI
      const contract = new ethers.Contract(poolAddress, SwapABI.abi, this.provider);
      //this.logger.info('contract %j', contract);
      this.contracts[poolAddress] = contract;
      if (this.contracts[poolAddress].provider !== this.provider) {
        this.logger.info(`${poolAddress} is not the latest`);
      }

      const listener = async (sender, recipient, amount0, amount1, sqrtPriceX96, liquidity, tick) => {
        try {
          this.logger.info(`池子 ${poolAddress} 发生 Swap:`, { sender, recipient, amount0, amount1, sqrtPriceX96, liquidity, tick });
          if (pool.belong_to === 'uniswapV3') {
            await this.arbLogicService.doProcess({
              netname: this.netname,
              pool_id: pool.id,
              sqrtPriceX96: sqrtPriceX96._hex,
              liquidity: liquidity._hex,
              tick: tick,
            });
          } else if (pool.belong_to === 'sushiV3') {
            const insertParams = {
              pool_id: pool.id,
              sqrtPriceX96: sqrtPriceX96._hex,
              liquidity: liquidity._hex,
              tick: tick,
              create_time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
              update_time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
            };
            const updateColumn = {
              sqrtPriceX96: sqrtPriceX96._hex,
              liquidity: liquidity._hex,
              tick: tick,
              update_time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
            };
            await this.poolSwapEventModel
              .createQueryBuilder()
              .insert()
              .into(PoolSwapEvent)
              .values(insertParams)
              .orUpdate(Object.keys(updateColumn))
              .execute();
          } else {
            throw new Error('pool belong_to error');
          }
        } catch (error) {
          this.logger.info(error);
        }
      };

      contract.on('Swap', listener);
      this.listeners[poolAddress] = () => contract.off('Swap', listener);

      this.logger.info(`已监听 ${poolAddress} 的 Swap 事件`);
      //this.logger.info('contract list %j', this.contracts);
    }
    this.logger.info('listener', Object.keys(this.listeners).length);
    this.logger.info('contracts', Object.keys(this.contracts).length);
    this.logger.info(
      '当前合约 Swap 监听数:',
      Object.values(this.contracts).map(c => c.listenerCount('Swap'))
    );
  }

  async stopListening() {
    this.logger.info('停止所有监听...');
    const poolAddresses = Object.keys(this.listeners);
    for (const poolAddress of poolAddresses) {
      try {
        this.listeners[poolAddress]?.();
        this.logger.info(`已移除 ${poolAddress} 的监听`);

        const contract = this.contracts[poolAddress];
        if (contract) {
          contract.removeAllListeners(); // 确保移除所有监听器
          this.logger.info(`已清除 ${poolAddress} 合约的所有监听器`);
        }
      } catch (err) {
        this.logger.warn(`解绑 ${poolAddress} 出错: ${err.message}`);
      }

      delete this.listeners[poolAddress];
      delete this.contracts[poolAddress];
    }
    this.logger.info('监听已全部移除');
  }

  async updateMonitorList(expectedProviderId?: number) {
    if (this.isUpdating) {
      this.logger.info('监听更新正在进行中，跳过本次调用');
      return;
    }
    if (expectedProviderId !== undefined && expectedProviderId !== this.currentProviderId) {
      this.logger.info(`updateMonitorList 被旧连接调用（id=${expectedProviderId}），忽略`);
      return;
    }
    this.isUpdating = true;
    try {
      await this.stopListening();
      this.monitoredPools = await this.fetchNewPoolList();
      await this.startListening();
    } catch (err) {
      this.logger.error('监听更新失败：', err);
    } finally {
      this.isUpdating = false;
    }
  }

  async fetchNewPoolList(): Promise<PoolMonitor[]> {
    // 这里可以请求 The Graph API 或数据库获取最新的池子地址
    const pools = await this.poolMonitorModel.createQueryBuilder().getMany();
    return pools;
  }

  // 每 3 小时自动更新监听
  //@TaskLocal('0 10 0/5 * * *')
  async scheduledUpdate() {
    await this.updateMonitorList();
  }
}
