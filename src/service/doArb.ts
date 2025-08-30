import { Provide, App } from '@midwayjs/decorator';
import { ethers, providers } from 'ethers';
import doArbABI from '../data/do_arb.json';
import { readFileSync } from 'fs';
import path = require('path');
import { BigNumber } from 'ethers';
//import { IQuoter } from '../types/Quoter';

// 定义主接口
interface IQuoterParams {
  token0Address: string;
  token1Address: string;
  amount: BigNumber;
  firstAmountOutMin: BigNumber;
  fee0: number;
  fee1: number;
}

@Provide()
export class DoArbService {
  public netUrl;
  public DO_ARB_ADDRESS;
  public POOL_FACTORY_CONTRACT_ADDRESS;
  public chainId;

  constructor(@App() private app) {} // 注入 app

  getProvider(): providers.Provider {
    return new ethers.providers.JsonRpcProvider(this.netUrl);
  }

  initParams(netName) {
    const netConfig = this.app.config.net;
    const foundItem = netConfig.find(item => item.net_name === netName);
    if (!foundItem) {
      throw new Error('lack net config');
    }
    this.DO_ARB_ADDRESS = foundItem.DO_ARB_ADDRESS;
    this.netUrl = foundItem.net_url;
    this.chainId = foundItem.id;
  }

  async exec(netNmae: string, params: IQuoterParams): Promise<string> {
    this.initParams(netNmae);
    const privateKeyPath = path.resolve(__dirname, '../data/pKey.pem');
    const privateKey = readFileSync(privateKeyPath, 'utf-8').trim();
    const wallet = new ethers.Wallet(privateKey, this.getProvider());

    const doArbContract = new ethers.Contract(this.DO_ARB_ADDRESS, doArbABI, wallet);
    const execResult = await doArbContract.executeArbitrage(
      params.token0Address,
      params.token1Address,
      params.amount,
      params.firstAmountOutMin,
      params.fee0,
      params.fee1,
      {
        gasLimit: 3000000, // 设置自定义 gas limit
        gasPrice: 150000000,
      }
    );
    // 等待交易确认并获取收据
    const receipt = await execResult.wait();
    return receipt;
  }
}
