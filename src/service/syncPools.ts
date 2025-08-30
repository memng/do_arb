import { Inject, Provide, App } from '@midwayjs/decorator';
import { GraphQlService } from './graphQl';
import { InnerGraphQlService } from './innerGraphQl';
import { ILogger } from '@midwayjs/logger';
import { InjectEntityModel } from '@midwayjs/orm';
import { Repository } from 'typeorm';
import { PoolMonitor } from '../entity/pool_monitor';
import dayjs from 'dayjs';
// 定义主接口
interface IMainParams {
  netname: string;
}

@Provide()
export class SyncPoolsService {
  @Inject()
  glService: GraphQlService;

  @Inject()
  innerGlService: InnerGraphQlService;

  @Inject()
  logger: ILogger;

  @InjectEntityModel(PoolMonitor)
  poolMonitorModel: Repository<PoolMonitor>;

  public netConfig;

  constructor(@App() private app) {}

  initParams(params: IMainParams) {
    const netConfig = this.app.config.net;
    const foundItem = netConfig.find(item => item.net_name === params.netname);
    if (!foundItem) {
      throw new Error('lack net config');
    }
    this.netConfig = foundItem;
  }

  async doProcess(netName) {
    this.initParams({ netname: netName });
    try {
      const finnalArray = [];
      const glData = await this.glService.fetchData(this.netConfig.SushiGraphUrl);
      if (glData.data.pools && glData.data.pools.length !== 0) {
        await this.poolMonitorModel.createQueryBuilder().delete().execute();
        for (const [index, element] of glData.data.pools.entries()) {
          try {
            this.logger.info('sushi_item %j', element);
            const sushiData = {
              token0: element.token0,
              token1: element.token1,
              feeTier: element.feeTier,
              chain_name_id: this.netConfig.net_name_id,
              belong_to: 'sushiV3',
              address: element.id,
              valid_flag: index,
              create_time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
              update_time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
            };
            const updateColumn = { update_time: dayjs().format('YYYY-MM-DD HH:mm:ss') };
            await this.poolMonitorModel
              .createQueryBuilder()
              .insert()
              .into(PoolMonitor)
              .values(sushiData)
              .orUpdate(Object.keys(updateColumn))
              .execute();
            const innerData = await this.innerGlService.fetchData(element.token0.id, element.token1.id, this.netConfig.UniswapGraphUrl);
            if (innerData.data.pools && innerData.data.pools.length !== 0) {
              for (const [index1, element1] of innerData.data.pools.entries()) {
                const uniData = {
                  token0: element1.token0,
                  token1: element1.token1,
                  feeTier: element1.feeTier,
                  chain_name_id: this.netConfig.net_name_id,
                  belong_to: 'uniswapV3',
                  address: element1.id,
                  valid_flag: index1,
                  create_time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
                  update_time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
                };
                const updateColumn = { update_time: dayjs().format('YYYY-MM-DD HH:mm:ss') };
                await this.poolMonitorModel
                  .createQueryBuilder()
                  .insert()
                  .into(PoolMonitor)
                  .values(uniData)
                  .orUpdate(Object.keys(updateColumn))
                  .execute();
              }
            }
          } catch (error) {
            this.logger.info('sync_pools_item_error %j', element);
            console.log(error);
          }
        }
      }
      return finnalArray;
    } catch (error) {
      console.log(error);
    }
  }
}
