import { Provide, App, Inject } from '@midwayjs/decorator';
import { ethers, providers } from 'ethers';
import UiProviderABI from '../data/AAvaUiProviderData.json';
import dayjs from 'dayjs';
import { InjectEntityModel } from '@midwayjs/orm';
import { Repository } from 'typeorm';
import { AaveSupply } from '../entity/aave_supply';
import { ILogger } from '@midwayjs/logger';

@Provide()
export class AavaSupplyService {
  @InjectEntityModel(AaveSupply)
  aaveSupplyModel: Repository<AaveSupply>;

  @Inject()
  logger: ILogger;

  public netUrl;
  public AAVA_Ui_PROVIDER_ADDRESS;
  public AAVA_POOL_PROVIDER_ADDRESS;
  public AAVA_POOL_ADDRESS;

  public chainId;
  public netNameId;

  constructor(@App() private app) {} // 注入 app

  getProvider(): providers.Provider {
    return new ethers.providers.JsonRpcProvider(this.netUrl);
  }

  initParams(netname: string) {
    const netConfig = this.app.config.net;
    const foundItem = netConfig.find(item => item.net_name === netname);
    if (!foundItem) {
      throw new Error('lack net config');
    }
    this.AAVA_Ui_PROVIDER_ADDRESS = foundItem.AAVA_Ui_Provider_address;
    this.AAVA_POOL_PROVIDER_ADDRESS = foundItem.AAVA_PoolAddressesProvider_address;
    this.AAVA_POOL_ADDRESS = foundItem.AAVA_Pool_address;
    this.netUrl = foundItem.net_url;
    this.chainId = foundItem.id;
    this.netNameId = foundItem.net_name_id;
  }

  async quote(netname: string) {
    this.initParams(netname);
    const uiProderContract = new ethers.Contract(this.AAVA_Ui_PROVIDER_ADDRESS, UiProviderABI, this.getProvider());
    const [availableLiquidity] = await uiProderContract.getReservesData(this.AAVA_POOL_PROVIDER_ADDRESS);
    this.logger.info('availableLiquidity %j', availableLiquidity);
    for (let i = 0; i < availableLiquidity.length; i++) {
      if (!availableLiquidity[i].flashLoanEnabled) {
        continue;
      }
      const insertData = {
        net_name_id: this.netNameId,
        underlyingAsset: availableLiquidity[i].underlyingAsset.toLowerCase(),
        availableLiquidity: availableLiquidity[i].availableLiquidity._hex,
        symbol: availableLiquidity[i].symbol,
        create_time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
        update_time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      };
      const updateColumn = {
        availableLiquidity: availableLiquidity[i].availableLiquidity._hex,
        symbol: availableLiquidity[i].symbol,
        update_time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      };
      await this.aaveSupplyModel.createQueryBuilder().insert().into(AaveSupply).values(insertData).orUpdate(Object.keys(updateColumn)).execute();
    }
    return availableLiquidity;
  }

  async getFlashLoanPremiumTotal(netname: string) {
    this.initParams(netname);
    const provider = this.getProvider();

    // const poolProxyContract = new ethers.Contract(this.AAVA_POOL_ADDRESS, POOLABI, provider);
    // const implementationAddress = await poolProxyContract.implementation();
    // console.log('POOL Implementation Address:', implementationAddress);

    // // 3. 连接 `POOL` 逻辑合约，读取 `FLASHLOAN_PREMIUM_TOTAL`
    const poolImplementationABI = [
      {
        inputs: [],
        name: 'FLASHLOAN_PREMIUM_TOTAL',
        outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }],
        stateMutability: 'view',
        type: 'function',
      },
    ];
    const IMPLEMENTATION_SLOT = '0x360894A13BA1A3210667C828492DB98DCA3E2076CC3735A920A3CA505D382BBC';
    const rawImplementationAddress = await provider.getStorageAt(this.AAVA_POOL_ADDRESS, IMPLEMENTATION_SLOT);
    const implementationAddress = ethers.utils.getAddress('0x' + rawImplementationAddress.slice(26)); // 处理存储数据
    console.log('POOL Implementation Address:', implementationAddress);

    const poolImplementationContract = new ethers.Contract(implementationAddress, poolImplementationABI, provider);
    const flashLoanPremiumTotal = await poolImplementationContract.FLASHLOAN_PREMIUM_TOTAL();
    console.log(flashLoanPremiumTotal);
    console.log('FLASHLOAN_PREMIUM_TOTAL:', flashLoanPremiumTotal.toString());

    return flashLoanPremiumTotal;
  }
}
